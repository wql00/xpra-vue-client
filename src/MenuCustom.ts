const MENU_CONTENT_LEFT_CLASS_NAME = 'menu-content-left'
const MENU_CONTENT_RIGHT_CLASS_NAME = 'menu-content-right'

export function noWindowList(): void {
  const open_windows = document.querySelector('#open_windows')
  if (open_windows) open_windows.remove()
}

export function addWindowListItem(win: any, wid: number, title: string): void {
  const li = document.createElement('li')
  li.className = 'windowlist-li'
  li.id = `windowlistitem${wid}`

  const a = document.createElement('a')
  a.id = `windowlistitemlink${wid}`
  a.addEventListener('mouseover', function (e: MouseEvent) {
    if (e.ctrlKey) {
      (window as any).client._window_set_focus(win)
    }
  })
  a.addEventListener('click', function (e: MouseEvent) {
    const target = e.target as HTMLElement
    if (target.classList.contains(MENU_CONTENT_RIGHT_CLASS_NAME)) return
    if (win.minimized) {
      win.toggle_minimized()
    } else {
      (window as any).client.set_focus(win)
    }
    ;(this.parentElement as HTMLElement).classList.add('-hide')
  })

  function hideWindowList(): void {
    const el = document.querySelector('#open_windows_list') as HTMLElement
    if (el) el.className = ''
  }

  const divLeft = document.createElement('div')
  divLeft.id = `windowlistdivleft${wid}`
  divLeft.className = 'menu-divleft'
  const img = new Image()
  img.id = `windowlistitemicon${wid}`
  img.src = 'favicon.png'
  img.className = MENU_CONTENT_LEFT_CLASS_NAME
  divLeft.append(img)

  const titleDiv = document.createElement('div')
  titleDiv.append(document.createTextNode(title))
  titleDiv.id = `windowlistitemtitle${wid}`
  titleDiv.className = MENU_CONTENT_LEFT_CLASS_NAME
  divLeft.append(titleDiv)

  const divRight = document.createElement('div')
  divRight.className = 'menu-divright'

  const img2 = new Image()
  img2.id = `windowlistitemclose${wid}`
  img2.src = 'icons/close.png'
  img2.title = 'Close'
  img2.className = MENU_CONTENT_RIGHT_CLASS_NAME
  img2.addEventListener('click', function (e: MouseEvent) {
    (window as any).client.send_close_window(win)
    e.stopPropagation()
    hideWindowList()
  })
  const img3 = new Image()
  img3.id = `windowlistitemmax${wid}`
  img3.src = 'icons/maximize.png'
  img3.title = 'Maximize'
  img3.addEventListener('click', function (e: MouseEvent) {
    win.toggle_maximized()
    e.stopPropagation()
    hideWindowList()
  })
  img3.className = MENU_CONTENT_RIGHT_CLASS_NAME
  const img4 = new Image()
  img4.id = `windowlistitemmin${wid}`
  img4.src = 'icons/minimize.png'
  img4.title = 'Minimize'
  img4.addEventListener('click', function (e: MouseEvent) {
    win.toggle_minimized()
    e.stopPropagation()
    hideWindowList()
  })
  img4.className = MENU_CONTENT_RIGHT_CLASS_NAME

  divRight.append(img2)
  divRight.append(img3)
  divRight.append(img4)
  a.append(divLeft)
  a.append(divRight)
  li.append(a)

  document.querySelector('#open_windows_list')!.append(li)
}

export function removeWindowListItem(itemId: number): void {
  const element = document.querySelector(`#windowlistitem${itemId}`)
  if (element && element.parentNode) element.remove()
}

export function initFloatMenu(): void {
  const floatMenu = document.querySelector('#float_menu') as HTMLElement
  if (!floatMenu) return

  let dragState: {
    startX: number
    startY: number
    startLeft: number
    startTop: number
    dragging: boolean
  } | null = null

  function onPointerDown(e: PointerEvent): void {
    const target = e.target as HTMLElement
    if (target.closest('.noDrag')) return
    dragState = {
      startX: e.clientX,
      startY: e.clientY,
      startLeft: parseFloat(floatMenu.style.left) || 0,
      startTop: parseFloat(floatMenu.style.top) || 0,
      dragging: false,
    }
    document.addEventListener('pointermove', onPointerMove)
    document.addEventListener('pointerup', onPointerUp)
    floatMenu.setPointerCapture(e.pointerId)
  }

  function onPointerMove(e: PointerEvent): void {
    if (!dragState) return
    const dx = e.clientX - dragState.startX
    const dy = e.clientY - dragState.startY
    if (!dragState.dragging && Math.abs(dx) + Math.abs(dy) > 3) {
      dragState.dragging = true
      ;(window as any).client.mouse_grabbed = true
    }
    if (!dragState.dragging) return
    floatMenu.style.left = `${dragState.startLeft + dx}px`
    floatMenu.style.top = `${dragState.startTop + dy}px`
  }

  function onPointerUp(_e: PointerEvent): void {
    if (!dragState) return
    document.removeEventListener('pointermove', onPointerMove)
    document.removeEventListener('pointerup', onPointerUp)
    if (dragState.dragging) {
      ;(window as any).client.mouse_grabbed = false
      ;(window as any).client.toolbar_position = 'custom'
      ;(window as any).client.reconfigure_all_trays()

      if (floatMenu.querySelector('.Menu')?.classList.contains('-vertical')) {
        dragState = null
        return
      }

      const topVal = parseFloat(floatMenu.style.top)
      const desktopHeight = (window as any).client.desktop_height as number
      const menuList = document.querySelector('#menu_list') as HTMLElement
      const openWindowsList = document.querySelector('#open_windows_list') as HTMLElement
      if (topVal > desktopHeight / 2) {
        if (menuList) menuList.style.bottom = '30px'
        if (openWindowsList) {
          openWindowsList.style.bottom = '30px'
          openWindowsList.style.borderTopLeftRadius = '3px'
          openWindowsList.style.borderTopRightRadius = '3px'
          openWindowsList.style.borderBottomLeftRadius = '0px'
          openWindowsList.style.borderBottomRightRadius = '0px'
        }
      } else {
        if (menuList) menuList.style.bottom = ''
        if (openWindowsList) {
          openWindowsList.style.bottom = ''
          openWindowsList.style.borderTopLeftRadius = '0px'
          openWindowsList.style.borderTopRightRadius = '0px'
          openWindowsList.style.borderBottomLeftRadius = '3px'
          openWindowsList.style.borderBottomRightRadius = '3px'
        }
      }
    }
    dragState = null
  }

  floatMenu.addEventListener('pointerdown', onPointerDown)
}
