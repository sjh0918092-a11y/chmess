import './styles/main.css';
import { startApp } from './app';
import fontLicense from './assets/fonts/OFL.txt?raw';

// Keep the font license with the standalone HTML distribution.
document.head.append(document.createComment(fontLicense));

startApp();
