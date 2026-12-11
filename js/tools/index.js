// Registro de las 12 herramientas. Tamaños iniciales en px del escenario (1920 × 1080).
import { selector, teams, questions } from './random.js';
import { noise, traffic, symbols, score } from './class.js';
import { clock, agenda } from './time.js';
import { quiz } from './quiz.js';
import { web } from './web.js';
import { calendar } from './calendar.js';

export const TOOLS = {
  selector: { icon: 'tool_selector', es: 'Selector', en: 'Picker', dEs: 'Elige al azar, sin repetir', dEn: 'Random pick, no repeats', w: 760, h: 640, mount: selector },
  teams: { icon: 'tool_equipos', es: 'Equipos', en: 'Teams', dEs: 'Parejas o grupos al azar', dEn: 'Random pairs or groups', w: 1100, h: 720, mount: teams },
  questions: { icon: 'tool_preguntas', es: 'Preguntas', en: 'Questions', dEs: 'Una pregunta al azar del banco', dEn: 'A random question from the bank', w: 960, h: 640, mount: questions },
  noise: { icon: 'tool_ruido', es: 'Ruido', en: 'Noise', dEs: 'Medidor con límite ajustable', dEn: 'Meter with adjustable limit', w: 760, h: 640, mount: noise },
  traffic: { icon: 'tool_semaforo', es: 'Semáforo', en: 'Traffic light', dEs: 'Indica cuándo trabajar o parar', dEn: 'Shows when to work or stop', w: 440, h: 780, mount: traffic },
  symbols: { icon: 'tool_simbolos', es: 'Símbolos', en: 'Work symbols', dEs: 'Silencio, parejas, grupo y más', dEn: 'Silence, pairs, groups and more', w: 920, h: 660, mount: symbols },
  agenda: { icon: 'tool_agenda', es: 'Agenda', en: 'Agenda', dEs: 'Actividades con su tiempo', dEn: 'Activities with their time', w: 1000, h: 700, mount: agenda },
  score: { icon: 'tool_marcador', es: 'Marcador', en: 'Scoreboard', dEs: 'Puntos por equipo', dEn: 'Points per team', w: 1040, h: 580, mount: score },
  quiz: { icon: 'tool_concurso', es: 'Concurso', en: 'Quiz game', dEs: 'Repaso por categorías', dEn: 'Review by category', w: 1280, h: 780, mount: quiz },
  clock: { icon: 'tool_reloj', es: 'Reloj', en: 'Clock', dEs: 'Agujas, digital y temporizador', dEn: 'Analog, digital and timer', w: 760, h: 760, mount: clock },
  web: { icon: 'tool_web', es: 'Ventana web', en: 'Web window', dEs: 'Videos, sitios y simulaciones', dEn: 'Videos, sites and simulations', w: 1280, h: 820, mount: web },
  calendar: { icon: 'tool_calendario', es: 'Calendario', en: 'Calendar', dEs: 'Eventos de la institución', dEn: 'School events', w: 1160, h: 800, mount: calendar },
};
export const TOOL_ORDER = Object.keys(TOOLS);
