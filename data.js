// RentCheck data: neighborhood medians, scenarios, and scoring rules.
// All medians are 1-bedroom figures, labelled in-app as 2026 estimates
// from public listings data. See README.md for sources.
// Currency is stored per neighborhood; rents are compared in that currency.
// Median snapshot date — shown in the app so the data's age is visible.
const DATA_UPDATED = "November 2026";

const NEIGHBORHOODS = [
  { id: "manhattan", city: "New York", name: "Manhattan", currency: "USD", symbol: "$", median1Bed: 4900 },
  { id: "brooklyn-williamsburg", city: "New York", name: "Brooklyn — Williamsburg", currency: "USD", symbol: "$", median1Bed: 3500 },
  { id: "queens-astoria", city: "New York", name: "Queens — Astoria", currency: "USD", symbol: "$", median1Bed: 2900 },
  { id: "sf-mission", city: "San Francisco", name: "Mission District", currency: "USD", symbol: "$", median1Bed: 3850 },
  { id: "sf-soma", city: "San Francisco", name: "SoMa", currency: "USD", symbol: "$", median1Bed: 3600 },
  { id: "la-santa-monica", city: "Los Angeles", name: "Santa Monica", currency: "USD", symbol: "$", median1Bed: 2800 },
  { id: "la-silver-lake", city: "Los Angeles", name: "Silver Lake", currency: "USD", symbol: "$", median1Bed: 2500 },
  { id: "la-koreatown", city: "Los Angeles", name: "Koreatown", currency: "USD", symbol: "$", median1Bed: 1800 },
  { id: "london-camden", city: "London", name: "Camden", currency: "GBP", symbol: "£", median1Bed: 2070 },
  { id: "london-hackney", city: "London", name: "Hackney", currency: "GBP", symbol: "£", median1Bed: 2020 },
  { id: "london-islington", city: "London", name: "Islington", currency: "GBP", symbol: "£", median1Bed: 2200 },
  { id: "toronto-downtown", city: "Toronto", name: "Downtown Toronto", currency: "CAD", symbol: "$", median1Bed: 2020 },
  { id: "toronto-north-york", city: "Toronto", name: "North York", currency: "CAD", symbol: "$", median1Bed: 2000 },
  { id: "toronto-scarborough", city: "Toronto", name: "Scarborough", currency: "CAD", symbol: "$", median1Bed: 1910 }
];

// Bedroom adjustment applied to the 1-bed median to get the expected rent
// for the listed size. Studio 0.85x, 1-bed 1.0x, 2-bed 1.35x, 3-bed 1.7x.
const BEDROOM_FACTOR = { 0: 0.85, 1: 1.0, 2: 1.35, 3: 1.7 };

const SCENARIOS = [
  {
    id: "scam",
    title: "Too good to be true",
    tag: "Likely scam",
    neighborhoodId: "manhattan",
    text: "Beautiful 2 bedroom apartment in Manhattan, only $900/month! Fully furnished, utilities included. I am currently abroad for work so I cannot show the apartment in person, but I can send photos. To secure it you must wire transfer the first month rent plus $900 deposit today via wire transfer — decide today, other applicants are waiting and it will go fast. Serious renters only, no time wasters."
  },
  {
    id: "overpriced",
    title: "Overpriced but real",
    tag: "Check carefully",
    neighborhoodId: "la-silver-lake",
    text: "Bright 1 bedroom apartment in Silver Lake, Los Angeles. Rent $3,400/month. Security deposit $5,100. Admin fee $400. 650 sq ft, 8 photos, in-person viewing available on Saturday. Written lease provided. Pet friendly building, laundry in unit."
  },
  {
    id: "fair",
    title: "Fair deal",
    tag: "Fair deal",
    neighborhoodId: "toronto-downtown",
    text: "1 bedroom condo in Downtown Toronto. Rent $2,100/month (CAD). Security deposit $2,100. No extra fees. 620 sq ft, 12 photos. In-person viewing offered this week, written lease provided, landlord is verifiable through the building management office."
  },
  {
    id: "hidden-fees",
    title: "Hidden-fees trap",
    tag: "Check carefully",
    neighborhoodId: "brooklyn-williamsburg",
    text: "Spacious 1 bedroom in Williamsburg, Brooklyn. Rent only $2,900/month! Security deposit $7,000. Admin fee $900 plus $150 application fee plus $150 move-in fee. 700 sq ft, 6 photos. In-person viewing available. Written lease provided."
  }
];

const RULES = {
  priceFairBand: 0.10,      // within +/-10% of expected median: fair
  pricePriceyBand: 0.30,    // 10-30% over: pricey
  priceFarBelow: -0.40,     // more than 40% below: red flag
  depositOneMonth: 1.0,
  depositTwoMonths: 2.0
};

if (typeof window !== "undefined") {
  window.RENTCHECK_DATA = { NEIGHBORHOODS: NEIGHBORHOODS, BEDROOM_FACTOR: BEDROOM_FACTOR, SCENARIOS: SCENARIOS, RULES: RULES, DATA_UPDATED: DATA_UPDATED };
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { NEIGHBORHOODS, BEDROOM_FACTOR, SCENARIOS, RULES, DATA_UPDATED };
}
