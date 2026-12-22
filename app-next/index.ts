import { registerRootComponent } from 'expo';
import { App } from './App';
// Android starts the app without a screen to ask for alerts: the task has to exist before anything is drawn.
import './src/alerts/news';

registerRootComponent(App);
