import { loadGuiSize, saveGuiSize, type GuiSize } from './scale'

/** Preferencia «Interfaz» reactiva: `McStage` recalcula la escala en cuanto cambia. */
export const guiSize = $state<{ value: GuiSize }>({ value: loadGuiSize() })

export function setGuiSize(size: GuiSize) {
  guiSize.value = size
  saveGuiSize(size)
}
