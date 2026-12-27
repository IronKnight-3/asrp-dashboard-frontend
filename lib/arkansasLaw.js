// Arkansas charge-name suggestions. These cite sections only; charge grading
// and sentencing depend on the exact facts and current law and are not inferred.
export const ARKANSAS_CODE_SOURCE = "https://arkleg.state.ar.us/Home/FTPDocument?path=%2FAssembly%2FMeeting+Attachments%2F008%2F26545%2FExhibit+C2.pdf";

export const ARKANSAS_CHARGES = [
  { charge: "Murder 1st degree", statute: "5-10-102" },
  { charge: "Murder 2nd degree", statute: "5-10-103" },
  { charge: "Manslaughter", statute: "5-10-104" },
  { charge: "Negligent homicide", statute: "5-10-105" },
  { charge: "Aggravated assault", statute: "5-13-204" },
  { charge: "Battery 2nd degree", statute: "5-13-202" },
  { charge: "Battery 3rd degree", statute: "5-13-203" },
  { charge: "Terroristic threatening", statute: "5-13-301" },
  { charge: "Robbery", statute: "5-12-102" },
  { charge: "Aggravated robbery", statute: "5-12-103" },
  { charge: "Theft of property", statute: "5-36-103" },
  { charge: "Theft by receiving", statute: "5-36-106" },
  { charge: "Burglary", statute: "5-39-201" },
  { charge: "Residential burglary", statute: "5-39-201" },
  { charge: "Criminal trespass", statute: "5-39-203" },
  { charge: "Breaking or entering", statute: "5-39-202" },
  { charge: "Arson", statute: "5-38-301" },
  { charge: "Possession of controlled substance", statute: "5-64-401" },
  { charge: "Possession with intent to deliver", statute: "5-64-401" },
  { charge: "Delivery of controlled substance", statute: "5-64-401" },
  { charge: "DWI", statute: "5-65-103" },
  { charge: "Public intoxication", statute: "5-71-212" },
  { charge: "Disorderly conduct", statute: "5-71-207" },
  { charge: "Obstructing governmental operations", statute: "5-54-102" },
  { charge: "Fleeing", statute: "5-54-125" },
  { charge: "Kidnapping", statute: "5-11-102" },
  { charge: "False imprisonment", statute: "5-11-103" },
  { charge: "Domestic battery", statute: "5-26-303" },
  { charge: "Stalking", statute: "5-71-229" },
  { charge: "Harassment", statute: "5-71-208" },
  { charge: "Terroristic act", statute: "5-13-310" },
  { charge: "DUI", statute: "5-65-103" },
  { charge: "Reckless driving", statute: "27-50-308" },
  { charge: "Felony speeding", statute: "27-50-302" },
  { charge: "Evading arrest", statute: "5-54-125" },
  { charge: "Resisting arrest", statute: "5-54-103" },
  { charge: "Assault on an officer", statute: "5-13-204" },
  { charge: "Criminal mischief", statute: "5-38-203" },
  { charge: "Endangering welfare of minor", statute: "5-27-205" },
];

export function getSuggestion(charge) {
  return ARKANSAS_CHARGES.find((c) => c.charge.toLowerCase() === String(charge || "").toLowerCase()) || null;
}
