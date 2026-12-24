// Version que se muestra en el pie del menu. Sale de src-tauri/tauri.conf.json al compilar (Vite importa el JSON y
// solo incluye este campo), asi nunca se queda desfasada respecto al instalador.
import { version } from '../../src-tauri/tauri.conf.json'

export const APP_VERSION: string = version
