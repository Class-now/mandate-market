import { selectOffer } from './mandate.mjs';
import { directory, mandate, now, offers } from './scenario.mjs';

console.log(JSON.stringify({
  mode: 'offline simulation',
  choice: selectOffer(mandate, offers, directory, now),
  overBudgetOnly: selectOffer(mandate, [offers[1]], directory, now),
  expiredMandate: selectOffer(mandate, offers, directory, mandate.expiresAt),
}, null, 2));
