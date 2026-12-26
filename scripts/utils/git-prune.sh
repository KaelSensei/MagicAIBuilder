#!/usr/bin/env bash
# Delete the worktrees and the local and GitHub branches whose work is merged.
#
#   bash git-prune.sh             print the plan, then ask before deleting
#   bash git-prune.sh --dry-run   print the plan and stop
#   bash git-prune.sh --yes       delete without asking
#
# Never deleted: main, master, develop, dev, staging, production, prod, old.
# Merged means: contained in one of those branches on origin, or the exact head
# commit of a merged pull request (which covers squash merges).
# If fetch or gh fails, the script stops before deleting anything.
#
# Limits: it cannot tell whether someone is working in a clean worktree whose
# branch has no unmerged commit (a branch just created from dev has none), and
# removing a worktree also removes its git-ignored files, such as .env.
# Needs git and gh (signed in).

set -euo pipefail

# Git Bash would rewrite arguments such as "refs/heads/x:<sha>" as Windows paths
export MSYS_NO_PATHCONV=1

# Branches that must never be deleted
PROTECTED="main master develop dev staging production prod old"
PUSH_BATCH=50

DRY_RUN=false
ASSUME_YES=false

# What GitHub and origin say
declare -A OPEN_HEAD=() OPEN_BASE=()    # branch name -> pull request number
declare -A MERGED_PR=()                 # "branch name <sha>" -> pull request number
declare -A MERGED_INTO=()               # full ref -> protected branch that contains it

# The plan
TREES=() LOCALS=() REMOTES=()           # worktree paths and branch names to delete
declare -A TREE_SHA=() TREE_BRANCH=() LOCAL_SHA=() REMOTE_SHA=()
declare -A HELD_BY=()                   # branch name -> kept worktree that uses it
PLAN_TREES="" PLAN_LOCALS="" PLAN_REMOTES="" PLAN_KEPT=""

DELETED=0 KEPT=0 FAILED=0

stop() {
  echo "Error: $1 Nothing was deleted." >&2
  exit 1
}

parse_options() {
  local option
  for option in "$@"; do
    case "$option" in
      --dry-run) DRY_RUN=true ;;
      --yes) ASSUME_YES=true ;;
      *) stop "unknown option '$option' (use --dry-run or --yes)." ;;
    esac
  done
}

is_protected() {
  [[ " $PROTECTED " == *" $1 "* ]]
}

# --- Facts ---------------------------------------------------------------

refresh_from_origin() {
  echo "Fetching and pruning remote refs..."
  git fetch --prune origin '+refs/heads/*:refs/remotes/origin/*' || stop "git fetch failed."
  # Only forgets worktrees whose folder is already gone
  git worktree prune -v || stop "git worktree prune failed."
}

load_pull_requests() {
  echo "Reading open and merged pull requests..."
  command -v gh >/dev/null || stop "gh is not installed."

  local url repo rows query
  url="$(git remote get-url origin)" || stop "there is no origin remote."
  repo="$(gh repo view "$url" --json nameWithOwner --jq .nameWithOwner)" || stop "gh cannot read $url."
  query='query($owner: String!, $name: String!, $endCursor: String) {
    repository(owner: $owner, name: $name) {
      pullRequests(first: 100, after: $endCursor, states: [OPEN, MERGED]) {
        totalCount
        pageInfo { hasNextPage endCursor }
        nodes { state number headRefName headRefOid baseRefName isCrossRepository }
      }
    }
  }'
  rows="$(gh api graphql --paginate -f owner="${repo%/*}" -f name="${repo#*/}" -f query="$query" \
    --jq '.data.repository.pullRequests | "total\t\(.totalCount)",
      (.nodes[] | [.state, .number, .headRefName, .headRefOid, .baseRefName, .isCrossRepository] | @tsv)')" ||
    stop "gh cannot list the pull requests."

  local total="" count=0 state number head sha base is_fork
  while IFS=$'\t' read -r state number head sha base is_fork; do
    if [ "$state" = total ]; then
      total="$number"
      continue
    fi
    count=$((count + 1))
    [ "$state" = OPEN ] && OPEN_BASE[$base]="$number"
    # The head of a fork's pull request is a branch of the fork, not ours
    [ "$is_fork" = false ] || continue
    case "$state" in
      OPEN) OPEN_HEAD[$head]="$number" ;;
      MERGED) MERGED_PR["$head $sha"]="$number" ;;
    esac
  done <<<"$rows"
  [ "$count" = "$total" ] || stop "gh listed $count pull requests out of ${total:-an unknown number}."
}

load_merged_refs() {
  local name refs ref
  for name in $PROTECTED; do
    git show-ref -q --verify "refs/remotes/origin/$name" || continue
    refs="$(git for-each-ref --merged="refs/remotes/origin/$name" --format='%(refname)' \
      refs/heads refs/remotes/origin)" || stop "git cannot list the merged branches."
    while read -r ref; do
      [ -z "$ref" ] || MERGED_INTO[$ref]="$name"
    done <<<"$refs"
  done
}

is_commit_merged() {
  local name
  for name in $PROTECTED; do
    git merge-base --is-ancestor "$1" "refs/remotes/origin/$name" 2>/dev/null && return 0
  done
  return 1
}

# --- Decisions -----------------------------------------------------------

# judge_branch <name> <full ref> <sha>: succeeds if it can go; REASON says why
judge_branch() {
  local name="$1" ref="$2" sha="$3"
  if is_protected "$name"; then
    REASON="protected"
  elif [ -n "${OPEN_HEAD[$name]:-}" ]; then
    REASON="open pull request #${OPEN_HEAD[$name]}"
  elif [ -n "${OPEN_BASE[$name]:-}" ]; then
    REASON="base of open pull request #${OPEN_BASE[$name]}"
  elif [ -n "${MERGED_INTO[$ref]:-}" ]; then
    REASON="contained in origin/${MERGED_INTO[$ref]}"
    return 0
  elif [ -n "${MERGED_PR["$name $sha"]:-}" ]; then
    REASON="merged by pull request #${MERGED_PR["$name $sha"]}"
    return 0
  else
    REASON="has commits that are not merged"
  fi
  return 1
}

# judge_worktree_files <path>: succeeds if removing it loses no work
judge_worktree_files() {
  local path="$1" top git_dir changes marker others
  REASON="its state cannot be read"
  top="$(git -C "$path" rev-parse --show-toplevel 2>/dev/null)" || return 1
  # A broken worktree inside another repository would answer for that repository
  [ "$top" = "$path" ] || return 1
  git_dir="$(git -C "$path" rev-parse --absolute-git-dir)" || return 1
  changes="$(git -C "$path" status --porcelain --untracked-files=normal --ignore-submodules=none)" || return 1
  others="$(git worktree list --porcelain)" || return 1

  if [ -n "$changes" ]; then
    REASON="has modified or untracked files"
    return 1
  fi
  for marker in rebase-merge rebase-apply MERGE_HEAD CHERRY_PICK_HEAD REVERT_HEAD BISECT_LOG; do
    if [ -e "$git_dir/$marker" ]; then
      REASON="a git operation is in progress ($marker)"
      return 1
    fi
  done
  if [[ "$others" == *"worktree $path/"* ]]; then
    REASON="contains another worktree"
    return 1
  fi
}

ignored_env_files() {
  git -C "$1" -c core.quotePath=false ls-files --others --ignored --exclude-standard --directory |
    grep -E '(^|/)\.env[^/]*/?$' || true
}

keep() {
  PLAN_KEPT+="  $1: $2"$'\n'
  KEPT=$((KEPT + 1))
}

# plan_worktree <path> <sha> <branch, empty if detached> <locked?>
plan_worktree() {
  local path="$1" sha="$2" branch="$3" locked="$4" env_file
  if [ "$path" = "$MAIN_TREE" ]; then
    REASON="main worktree"
  elif "$locked"; then
    REASON="locked"
  elif ! judge_worktree_files "$path"; then
    :
  elif [ "$(git -C "$path" rev-parse --absolute-git-dir 2>/dev/null)" = "$CURRENT_GIT_DIR" ]; then
    REASON="the script was started here"
  elif [ -z "$branch" ] && ! is_commit_merged "$sha"; then
    REASON="detached on a commit that is not merged"
  elif [ -n "$branch" ] && ! judge_branch "$branch" "refs/heads/$branch" "$sha"; then
    REASON="branch $branch: $REASON"
  else
    [ -n "$branch" ] || REASON="on a commit that is already merged"
    TREES+=("$path")
    TREE_SHA[$path]="$sha"
    TREE_BRANCH[$path]="$branch"
    PLAN_TREES+="  $path (${branch:-detached}): $REASON"$'\n'
    while read -r env_file; do
      [ -z "$env_file" ] || PLAN_TREES+="      also deletes the ignored file $env_file"$'\n'
    done <<<"$(ignored_env_files "$path")"
    return
  fi
  [ -z "$branch" ] || HELD_BY[$branch]="$path"
  keep "worktree $path" "$REASON"
}

plan_worktrees() {
  local list key value path="" sha="" branch="" locked=false
  CURRENT_GIT_DIR="$(git rev-parse --absolute-git-dir)" || stop "this is not a git repository."
  list="$(git worktree list --porcelain)" || stop "git cannot list the worktrees."
  MAIN_TREE="${list%%$'\n'*}"
  MAIN_TREE="${MAIN_TREE#worktree }"
  while read -r key value; do
    case "$key" in
      worktree) path="$value" sha="" branch="" locked=false ;;
      HEAD) sha="$value" ;;
      branch) branch="${value#refs/heads/}" ;;
      locked) locked=true ;;
      "") plan_worktree "$path" "$sha" "$branch" "$locked" ;;
    esac
  done <<<"$list"$'\n'
}

plan_branches() {
  local refs sha ref name
  refs="$(git for-each-ref --format='%(objectname) %(refname)' refs/heads refs/remotes/origin)" ||
    stop "git cannot list the branches."
  while read -r sha ref; do
    case "$ref" in
      "" | refs/remotes/origin/HEAD) ;;
      refs/heads/*)
        name="${ref#refs/heads/}"
        if ! judge_branch "$name" "$ref" "$sha"; then
          keep "local branch $name" "$REASON"
        elif [ -n "${HELD_BY[$name]:-}" ]; then
          keep "local branch $name" "used by the kept worktree ${HELD_BY[$name]}"
        else
          LOCALS+=("$name")
          LOCAL_SHA[$name]="$sha"
          PLAN_LOCALS+="  $name: $REASON"$'\n'
        fi
        ;;
      *)
        name="${ref#refs/remotes/origin/}"
        if judge_branch "$name" "$ref" "$sha"; then
          REMOTES+=("$name")
          REMOTE_SHA[$name]="$sha"
          PLAN_REMOTES+="  $name: $REASON"$'\n'
        else
          keep "GitHub branch $name" "$REASON"
        fi
        ;;
    esac
  done <<<"$refs"
}

print_plan() {
  echo ""
  echo "=== Kept ($KEPT) ==="
  printf '%s' "$PLAN_KEPT"
  echo ""
  echo "=== Will be deleted ==="
  echo "Worktrees (${#TREES[@]}), with their git-ignored files:"
  printf '%s' "$PLAN_TREES"
  echo "Local branches (${#LOCALS[@]}):"
  printf '%s' "$PLAN_LOCALS"
  echo "GitHub branches (${#REMOTES[@]}):"
  printf '%s' "$PLAN_REMOTES"
  echo ""
}

confirm() {
  local answer=""
  "$ASSUME_YES" && return
  [ -t 0 ] || stop "there is no terminal to answer from (use --yes to skip the question)."
  read -r -p "Delete all of this? Type yes to continue: " answer || true
  if [ "$answer" != yes ]; then
    echo "The answer was not 'yes'. Nothing was deleted."
    exit 0
  fi
}

# --- Deletion: only what is still as planned -----------------------------

deleted() { echo "  Deleted $1"; DELETED=$((DELETED + 1)); }
spared() { echo "  Kept $1: $2"; KEPT=$((KEPT + 1)); }
failed() { echo "  FAILED $1: $2"; FAILED=$((FAILED + 1)); }

delete_worktrees() {
  local path error
  for path in "${TREES[@]}"; do
    if [ "$(git -C "$path" rev-parse HEAD 2>/dev/null)" != "${TREE_SHA[$path]}" ] ||
      [ "$(git -C "$path" branch --show-current 2>/dev/null)" != "${TREE_BRANCH[$path]}" ]; then
      spared "worktree $path" "it moved since the plan"
    elif ! judge_worktree_files "$path"; then
      spared "worktree $path" "$REASON"
    elif error="$(git worktree remove "$path" 2>&1)"; then
      deleted "worktree $path"
      continue
    else
      failed "worktree $path" "$error"
    fi
    [ -z "${TREE_BRANCH[$path]}" ] || HELD_BY[${TREE_BRANCH[$path]}]="$path"
  done
}

delete_local_branches() {
  local name error
  for name in "${LOCALS[@]}"; do
    if [ -n "${HELD_BY[$name]:-}" ]; then
      spared "local branch $name" "its worktree is still there"
    elif [ "$(git rev-parse -q --verify "refs/heads/$name")" != "${LOCAL_SHA[$name]}" ]; then
      spared "local branch $name" "it moved since the plan"
    elif error="$(git branch -D -- "$name" 2>&1)"; then
      deleted "local branch $name"
    else
      failed "local branch $name" "$error"
    fi
  done
}

# One push for many branches: each has its own lease, so origin refuses the
# ones that moved since the plan and deletes the others.
delete_github_branches() {
  local start name leases refs report line
  for ((start = 0; start < ${#REMOTES[@]}; start += PUSH_BATCH)); do
    leases=() refs=()
    for name in "${REMOTES[@]:start:PUSH_BATCH}"; do
      leases+=("--force-with-lease=refs/heads/$name:${REMOTE_SHA[$name]}")
      refs+=(":refs/heads/$name")
    done
    # --no-verify: deleting a branch pushes no code, skip the pre-push checks
    report="$(git push --no-verify --porcelain "${leases[@]}" origin "${refs[@]}")" || true
    for name in "${REMOTES[@]:start:PUSH_BATCH}"; do
      line="$(grep -F ":refs/heads/$name"$'\t' <<<"$report")" || true
      case "$line" in
        -*) deleted "GitHub branch $name" ;;
        *"(stale info)"*) spared "GitHub branch $name" "it moved since the plan" ;;
        *) failed "GitHub branch $name" "${line:-the push failed}" ;;
      esac
    done
  done
}

main() {
  parse_options "$@"
  refresh_from_origin
  load_pull_requests
  load_merged_refs
  plan_worktrees
  plan_branches
  print_plan

  if "$DRY_RUN"; then
    echo "Dry run: nothing was deleted."
    return
  fi
  if [ $((${#TREES[@]} + ${#LOCALS[@]} + ${#REMOTES[@]})) = 0 ]; then
    echo "Nothing to delete."
    return
  fi
  confirm

  echo "Deleting..."
  delete_worktrees
  delete_local_branches
  delete_github_branches
  echo ""
  echo "Done: $DELETED deleted, $KEPT kept, $FAILED failed."
  [ "$FAILED" = 0 ]
}

main "$@"
