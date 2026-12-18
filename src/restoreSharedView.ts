import { sharedViewSearch } from './utils/sharedView';

// Resolve the portable path before any scene reads its startup parameters.
// Replace this entry so Back goes to the page the visitor actually came from.
const search = sharedViewSearch(location.pathname);
if (search) history.replaceState(history.state, '', '/' + search);
