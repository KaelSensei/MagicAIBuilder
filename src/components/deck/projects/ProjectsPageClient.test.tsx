/**
 * The list of deck projects as its owner uses it (I-113 slice 2). Sociable: the real page, hook,
 * requests and catalogs, on the real handlers over an in-memory store.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it, vi } from "vitest";
import { AppRouter } from "@/test/app-router";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { ProjectsPageClient } from "./ProjectsPageClient";
import {
  projectMswHandlers,
  projectServer,
  type ProjectServer,
} from "@/test/deck-project-server";

const push = vi.fn<(href: string) => void>();

let server: ProjectServer;
const msw = setupMsw(...projectMswHandlers(() => server));
beforeEach(() => {
  server = projectServer();
  push.mockReset();
});

function open(locale: TestLocale = "en") {
  renderWithProviders(
    <AppRouter push={push}>
      <ProjectsPageClient />
    </AppRouter>,
    { locale }
  );
  return userEvent.setup();
}

it("says what a project is while there is none", async () => {
  open();

  expect(await screen.findByText(/^You have no project yet\./)).toBeVisible();
  expect(
    screen.getByRole("heading", { name: "Deck projects", level: 1 })
  ).toBeVisible();
  expect(screen.getByText(/a project never changes a deck/)).toBeVisible();
});

it("lists each project with its slots and its count", async () => {
  const id = await server.seed("pairs10", "My guilds");
  await server.seed("identities32");
  open();

  const link = await screen.findByRole("link", { name: "My guilds" });
  expect(link).toHaveAttribute("href", `/projects/${id}`);
  const [guilds, all] = screen.getAllByRole("listitem");
  expect(guilds).toHaveTextContent("The 10 colour pairs");
  expect(guilds).toHaveTextContent("1 of 10 built, 0 planned, 9 empty");
  expect(all).toHaveTextContent("1 of 32 built, 0 planned, 31 empty");
});

it("counts in French, each word in its number", async () => {
  await server.seed("pairs10");
  open("fr");

  expect(await screen.findByRole("listitem")).toHaveTextContent(
    "1 sur 10 construit, 0 prévu, 9 vides"
  );
});

it("creates a project from a template and a name, and opens it", async () => {
  const user = open();
  await user.click(await screen.findByRole("button", { name: "New project" }));
  const dialog = screen.getByRole("dialog", { name: "New project" });
  const create = within(dialog).getByRole("button", {
    name: "Create the project",
  });
  expect(
    within(dialog).getByText("You can keep up to 50 projects.")
  ).toBeVisible();
  expect(create).toBeDisabled();

  await user.selectOptions(
    within(dialog).getByRole("combobox", { name: "Slots" }),
    "The 5 wedges: a colour and its two enemies"
  );
  await user.type(
    within(dialog).getByRole("textbox", { name: "Project name" }),
    "Khans"
  );
  await user.click(create);

  await waitFor(() => expect(push).toHaveBeenCalledOnce());
  const [made] = await server.projects.list("ana");
  expect(made).toMatchObject({ name: "Khans", template: "wedges5" });
  expect(push.mock.calls[0]?.[0]).toBe(`/projects/${made?.id}`);
});

it("keeps what was typed when the project is not created, and says why", async () => {
  msw.use(
    http.post("*/api/projects", () =>
      HttpResponse.json({ reason: "full" }, { status: 409 })
    )
  );
  const user = open();
  await user.click(await screen.findByRole("button", { name: "New project" }));
  const name = screen.getByRole("textbox", { name: "Project name" });
  await user.type(name, "Khans{Enter}");

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "You already have 50 projects"
  );
  expect(name).toHaveValue("Khans");
  expect(push).not.toHaveBeenCalled();
});

it.each([
  [503, { reason: "notReady" }, "Projects are not open yet."],
  [401, {}, "Your session has ended."],
  [429, {}, "Too many requests."],
  [500, {}, "Your projects could not be loaded."],
])("says why the list is not there on a %i", async (status, body, sentence) => {
  msw.use(
    http.get("*/api/projects", () => HttpResponse.json(body, { status }))
  );
  open();

  expect(await screen.findByText(new RegExp(`^${sentence}`))).toBeVisible();
  expect(
    screen.queryByText(/^You have no project yet/)
  ).not.toBeInTheDocument();
});

it("reads the list again on request", async () => {
  await server.seed();
  msw.use(
    http.get("*/api/projects", () => HttpResponse.error(), { once: true })
  );
  const user = open();
  await user.click(await screen.findByRole("button", { name: "Try again" }));

  expect(
    await screen.findByRole("link", { name: "One of each" })
  ).toBeVisible();
});
