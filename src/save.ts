import { Game, readLog } from './game.ts'

// Keep the existing browser keys so players can continue pre-menu games.
// The gallery and control preferences have independent lifetimes.
const logKey = 'fishing-inversion.log.v1'
const dawnKey = 'fishing-inversion.dawn.v1'
const endingKey = 'fishing-inversion.escape.v1'
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function loadGame(store?: Store): Game | undefined {
  try {
    const storage = store ?? localStorage
    const raw = storage.getItem(logKey)
    const log = readLog(raw)
    // An empty log means the player started but hasn't landed a catch yet.
    if (!log.length && raw !== '[]') return
    return new Game(log, Number(storage.getItem(dawnKey)), storage.getItem(endingKey))
  } catch {
    // Browsers can deny storage entirely. Play can continue in memory.
    return
  }
}

export function saveGame(game: Game, store?: Store) {
  try {
    const storage = store ?? localStorage
    const count = game.log.length
    const ending = game.finalCatch && !game.finished ? 'pending:' + count : game.savedEscape
    storage.setItem(logKey, JSON.stringify(game.log))
    storage.setItem(dawnKey, String(count - game.catchesToday))
    if (ending) storage.setItem(endingKey, ending)
    else storage.removeItem(endingKey)
    return true
  } catch {
    return false
  }
}
