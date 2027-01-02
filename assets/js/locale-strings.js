/* ============================================================
   Suite locale-strings: the texts of the language picker and of the ⚙️ drawer,
   one dictionary per locale with the same keys. locale-picker.js loads this file
   next to itself, before it draws anything. Adding a language means adding one
   dictionary here. An app's own rows take their texts from the app's own
   strings.<locale>.js.
   Canonical source: apptonomia/doc/templates/assets/js/locale-strings.js. Copies in
   each app must stay byte-identical.
   ============================================================ */
window.LocalePickerStrings = {
  es: {
    pickerLabel: 'Idioma: ', pickerList: 'Idiomas disponibles', language: '🌐 Idioma',
    title: 'Ajustes', close: 'Cerrar ajustes', help: 'Se guarda en este dispositivo.',
    theme: 'Tema', themeLight: 'Claro', themeDark: 'Oscuro',
    textSize: 'Tamaño de letra', small: 'Pequeño', normal: 'Normal', large: 'Grande',
    contrast: 'Alto contraste', successSound: 'Sonido de acierto', errorSound: 'Sonido de error',
    resetLabel: 'Borra el progreso, las estrellas y los ajustes de este dispositivo. La app vuelve a empezar de cero.',
    resetButton: 'Borrar todo y empezar de cero',
    resetWarn: '¿Seguro? Se borrará todo lo guardado en este dispositivo. No se puede deshacer.',
    resetYes: 'Sí, borrar todo', resetNo: 'No, cancelar',
    personLabel: 'Borra el nombre y los datos personales guardados en este dispositivo. El progreso se conserva.',
    personButton: 'Borrar los datos de la persona',
    personWarn: '¿Seguro? Se borrarán los datos personales de este dispositivo. El progreso se conserva.',
    personYes: 'Sí, borrar', personNo: 'No, cancelar', personDone: 'Hecho. Se han borrado los datos personales.'
  },
  en: {
    pickerLabel: 'Language: ', pickerList: 'Available languages', language: '🌐 Language',
    title: 'Settings', close: 'Close settings', help: 'Saved on this device.',
    theme: 'Theme', themeLight: 'Light', themeDark: 'Dark',
    textSize: 'Text size', small: 'Small', normal: 'Normal', large: 'Large',
    contrast: 'High contrast', successSound: 'Correct answer sound', errorSound: 'Error sound',
    resetLabel: 'Deletes the progress, stars and settings saved on this device. The app starts again from zero.',
    resetButton: 'Delete everything and start from zero',
    resetWarn: 'Are you sure? Everything saved on this device will be deleted. This cannot be undone.',
    resetYes: 'Yes, delete everything', resetNo: 'No, cancel',
    personLabel: 'Deletes the name and personal data saved on this device. The progress is kept.',
    personButton: 'Erase the person’s data',
    personWarn: 'Are you sure? The personal data saved on this device will be deleted. The progress is kept.',
    personYes: 'Yes, erase', personNo: 'No, cancel', personDone: 'Done. The personal data has been erased.'
  }
};
