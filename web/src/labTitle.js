// The lab's display title: the page <title> (vite.config.js fills index.html's %LAB_TITLE%) and the header. The server's data.js TITLE is the same words.
// The airline's short name comes from the shared brand file, never typed here.
import { AIRLINE } from "./brand/airlineBrand.js";

// The header shows LAB_NAME as the brand name and LAB_TAG as the shared tagline under it; together they read LAB_TITLE.
export const LAB_NAME = `${AIRLINE.shortName} Agent Governance`;
export const LAB_TAG = "Demo Lab";
export const LAB_TITLE = `${LAB_NAME} ${LAB_TAG}`;
// The header's logo mark: the initials of LAB_NAME ("PAG"), so it follows the airline's name like the title does.
export const LAB_MARK = LAB_NAME.split(/\s+/).map((w) => w[0]).join("").toUpperCase();
