/* Public settings only. Keep form management links and credentials private.
 * Match the submission window in Microsoft Forms. Dates below are UTC.
 */
window.NEURSIM = {
  posterFormUrl: "https://forms.cloud.microsoft/r/XLE5nHxwAK", // Public response link, never the editor or flow URL
  posterOpen: "2027-01-01T12:00:00Z",
  posterClose: "2027-04-16T12:00:00Z", // exclusive, through April 15 AoE
  challengeClose: "2027-04-16T12:00:00Z",
  showNusLogo: true, // set to false to use an affiliation link instead of the logo
  // Optional per-person replacements in docs/assets/portraits/. Use a filename, not a URL.
  // Keys match the data-person values on the home page. Blank keeps the current portrait or initials.
  portraitFiles: { "linyuan-li": "" },
  // Optional single portal. Per-track settings take priority.
  commonSubmit: "",
  commonBoard: "",
  tracks: {
    build:   { data: "", kit: "", board: "", submit: "", notice: "", paused: false, close: "" },
    observe: { data: "", kit: "", board: "", submit: "", notice: "", paused: false, close: "" },
    act:     { data: "", kit: "", board: "", submit: "", notice: "", paused: false, close: "" }
  },
  // Change after CVPR assigns a session. Enter the date as YYYY-MM-DD.
  workshopDay: "", // 2027-06-20 or 2027-06-21
  slot: "", // morning or afternoon
  room: ""
};


