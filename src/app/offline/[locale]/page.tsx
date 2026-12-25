/**
 * The page that reads the deck saved on a device (I-19 slice 3), at
 * `/offline/en` and `/offline/fr`. The offline worker opens it when any page
 * of the site is asked for without a connection (`public/offline-sw.js`).
 *
 * @module app/offline/[locale]/page
 */
import { OfflineReader } from "@/components/offline/OfflineReader";

/** The page. It knows nothing until it runs in the reader's browser. */
export default function OfflinePage() {
  return <OfflineReader />;
}
