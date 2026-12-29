import './styles/main.css';
import './styles/level.css';
import './styles/side.css';
import './styles/contents.css';
import './styles/console.css';
import { startApp } from './app';
import fontLicense from './assets/fonts/OFL.txt?raw';
import titleFontLicense from './assets/fonts/KodusPixel-OFL.txt?raw';
import centuryLicense from './assets/fonts/X11Century-LICENSE.txt?raw';

// Keep the font license with the standalone HTML distribution.
document.head.append(document.createComment(fontLicense), document.createComment(titleFontLicense), document.createComment(centuryLicense));

startApp();
