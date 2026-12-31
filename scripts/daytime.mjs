// Choose a local noon for browser tooling without replacing performance APIs.
// IANA Etc/GMT uses the inverse sign of the UTC offset.
const offset = new Date().getUTCHours() - 12;
export const daytimeZone = 'Etc/GMT' + (offset > 0 ? '+' : '') + (offset || '');
