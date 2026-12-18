import { render } from 'preact';
import '../styles/tokens.css';
import '../styles/ui.css';
import '../styles/app.css';
import '../styles/v18.css';
import { DesignPage } from './DesignPage';

render(<DesignPage />, document.getElementById('app')!);
