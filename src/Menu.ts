const ACTIVE_CLASS_NAME = '-active'
const ANIMATING_CLASS_NAME = '-animating'
const HAS_SUBMENU_CLASS_NAME = '-hasSubmenu'
const HIDE_CLASS_NAME = '-hide'
const MENU_CLASS_NAME = 'Menu'
const VISIBLE_CLASS_NAME = '-visible'

function showMenu(this: HTMLElement): void {
  const ul = this.querySelector('ul')
  if (!ul) return

  if (ul.classList.contains(HIDE_CLASS_NAME)) {
    ul.classList.remove(HIDE_CLASS_NAME)
    ul.parentElement!.classList.remove(ACTIVE_CLASS_NAME)
    return
  }

  if (ul.classList.contains(VISIBLE_CLASS_NAME)) return

  this.classList.add(ACTIVE_CLASS_NAME)
  ul.classList.add(ANIMATING_CLASS_NAME)
  ul.classList.add(VISIBLE_CLASS_NAME)
  setTimeout(() => {
    ul.classList.remove(ANIMATING_CLASS_NAME)
  }, 25)
}

function hideMenu(this: HTMLElement): void {
  const ul = this.querySelector('ul')
  if (!ul || !ul.classList.contains(VISIBLE_CLASS_NAME)) return

  this.classList.remove(ACTIVE_CLASS_NAME)
  ul.classList.add(ANIMATING_CLASS_NAME)
  setTimeout(() => {
    ul.classList.remove(VISIBLE_CLASS_NAME)
    ul.classList.remove(ANIMATING_CLASS_NAME)
  }, 300)
}

function hideAllInactiveMenus(this: HTMLElement): void {
  const parent = this.parentElement
  if (!parent) return
  const items = parent.querySelectorAll(
    `li.${HAS_SUBMENU_CLASS_NAME}.${ACTIVE_CLASS_NAME}:not(:hover)`
  )
  items.forEach((e) => {
    const el = e as HTMLElement & { hideMenu?: () => void }
    el.hideMenu?.()
  })
}

function hideAllMenus(this: HTMLElement): void {
  const parent = this.parentElement
  if (!parent) return
  const items = parent.querySelectorAll(`li.${HAS_SUBMENU_CLASS_NAME}`)
  items.forEach((e) => {
    const el = e as HTMLElement & { hideMenu?: () => void }
    el.hideMenu?.()
  })
}

window.addEventListener('load', () => {
  document.querySelectorAll(`.${MENU_CLASS_NAME} li.${HAS_SUBMENU_CLASS_NAME}`).forEach((e) => {
    const el = e as HTMLElement & { showMenu?: () => void; hideMenu?: () => void }
    el.showMenu = showMenu
    el.hideMenu = hideMenu
  })

  document.querySelectorAll(`.${MENU_CLASS_NAME} > li.${HAS_SUBMENU_CLASS_NAME}`).forEach((e) => {
    e.addEventListener('click', showMenu as EventListener)
  })

  document.querySelectorAll(`.${MENU_CLASS_NAME} > li.${HAS_SUBMENU_CLASS_NAME} li`).forEach((e) => {
    e.addEventListener('mouseenter', hideAllInactiveMenus as EventListener)
  })

  document.querySelectorAll(
    `.${MENU_CLASS_NAME} > li.${HAS_SUBMENU_CLASS_NAME} li.${HAS_SUBMENU_CLASS_NAME}`
  ).forEach((e) => {
    e.addEventListener('mouseenter', showMenu as EventListener)
  })

  document.querySelectorAll('a').forEach((e) => {
    e.addEventListener('click', hideAllMenus as EventListener)
  })

  document.addEventListener('click', hideAllInactiveMenus as EventListener)
})
