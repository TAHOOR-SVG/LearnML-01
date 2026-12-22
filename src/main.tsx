import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Handle Firebase email actions before login redirects can drop the code.
const action = new URLSearchParams(window.location.search);
const resetCode = action.get('oobCode');
if (action.get('mode') === 'resetPassword' && resetCode) {
  window.history.replaceState(null, '', '/reset-password#' + new URLSearchParams({oobCode: resetCode}));
}

createRoot(document.getElementById('root')!).render(<App />);
