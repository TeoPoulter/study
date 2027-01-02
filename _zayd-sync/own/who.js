// Whose practice this is. A page that embeds Zayd gives a short id after the # (never sent to any server), so pupils
// sharing a device each keep their own history and weak āyāt.
const u = (new URLSearchParams(location.hash.slice(1)).get('u') || '').toLowerCase();
export const who = /^[a-z0-9-]{1,40}$/.test(u) ? u : '';
export const mine = (k) => 'rv.' + (who ? who + '.' : '') + k;
