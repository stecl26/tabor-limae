import './stile.css';
import { avvia } from './main';
import { allineaConWorker, elaboratoreWorker } from './elaboratore-worker';

const radice = document.getElementById('app');
if (radice) avvia(radice, elaboratoreWorker, allineaConWorker);
