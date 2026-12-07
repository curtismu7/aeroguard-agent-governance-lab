import { AIRLINE } from "./brand/airlineBrand.js";

// The small consumer home page: content only; SiteHome owns its layout and every prompt is verbatim from data/prompts.json.
export const site = Object.freeze({
  nav: [
    { label: "My trips", prompt: "show my upcoming trips" },
    { label: "Flight status", prompt: "what is the status of my flight to Denver" },
  ],
  hero: {
    title: `Travel with ${AIRLINE.shortName}`,
    blurb: "Check a trip, follow a flight, or ask the assistant to help with a booking.",
  },
  section: "What would you like to do?",
  cards: [
    { id: "trips", title: "Your upcoming trips", sub: "See the trips linked to your traveller profile.", cta: "Show my trips", prompt: "show my upcoming trips" },
    { id: "status", title: "Flight status", sub: "Ask about your flight to Denver.", cta: "Check flight status", prompt: "what is the status of my flight to Denver" },
    { id: "book", title: "Denver in business", sub: `${AIRLINE.flightPrefix} travel, made up for this lab.`, price: "$380", cta: "Ask to book", prompt: "book a business seat to Denver for $380" },
  ],
  fine: `Flights, prices, travellers and account details are made up for this lab. ${AIRLINE.name} is fictional.`,
});
