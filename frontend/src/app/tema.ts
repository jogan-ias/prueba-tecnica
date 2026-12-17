import { definePreset } from '@primeng/themes';
import Aura from '@primeng/themes/aura';

/**
 * Tema Aura con una paleta "cacao" como color primario. El tono 500 (fondo de
 * botones) tiene contraste 5,8:1 con texto blanco (WCAG AA exige 4,5:1).
 */
export const TemaCacao = definePreset(Aura, {
  semantic: {
    primary: {
      50: '#faf6f3',
      100: '#f2e8e1',
      200: '#e4cfc0',
      300: '#d0ad95',
      400: '#b48466',
      500: '#8a5a3c',
      600: '#74492f',
      700: '#5e3a26',
      800: '#4a2e1f',
      900: '#3b2519',
      950: '#21140d',
    },
  },
});

/** Textos de PrimeNG en español, incluidas las etiquetas ARIA del paginador. */
export const TRADUCCION_PRIMENG = {
  emptyMessage: 'Sin resultados',
  // Calendario (p-datepicker)
  firstDayOfWeek: 1,
  dayNames: [
    'domingo',
    'lunes',
    'martes',
    'miércoles',
    'jueves',
    'viernes',
    'sábado',
  ],
  dayNamesShort: ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'],
  dayNamesMin: ['D', 'L', 'M', 'X', 'J', 'V', 'S'],
  monthNames: [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
  ],
  monthNamesShort: [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sep',
    'oct',
    'nov',
    'dic',
  ],
  today: 'Ahora',
  clear: 'Borrar',
  weekHeader: 'Sem',
  am: 'a. m.',
  pm: 'p. m.',
  chooseYear: 'Elegir año',
  chooseMonth: 'Elegir mes',
  chooseDate: 'Elegir fecha',
  prevDecade: 'Década anterior',
  nextDecade: 'Década siguiente',
  prevYear: 'Año anterior',
  nextYear: 'Año siguiente',
  prevMonth: 'Mes anterior',
  nextMonth: 'Mes siguiente',
  prevHour: 'Hora anterior',
  nextHour: 'Hora siguiente',
  prevMinute: 'Minuto anterior',
  nextMinute: 'Minuto siguiente',
  aria: {
    firstPageLabel: 'Primera página',
    lastPageLabel: 'Última página',
    nextPageLabel: 'Página siguiente',
    prevPageLabel: 'Página anterior',
    pageLabel: 'Página {page}',
    rowsPerPageLabel: 'Filas por página',
    close: 'Cerrar',
    navigation: 'Navegación',
    jumpToPageDropdownLabel: 'Ir a la página',
  },
};

/** Configuración de PrimeNG compartida por la app y las pruebas. */
export const CONFIG_PRIMENG = {
  theme: {
    preset: TemaCacao,
    options: {
      darkModeSelector: false,
      // PrimeNG en su propia capa CSS: las utilidades de Tailwind pueden ajustarlo.
      cssLayer: {
        name: 'primeng',
        order: 'theme, base, primeng, components, utilities',
      },
    },
  },
  translation: TRADUCCION_PRIMENG,
  ripple: false,
};
