export interface NotificationCallbacks {
  onAction?: (nid: number, action_id: string) => void
  onClose?: (nid: number, reason: number, reason_str: string) => void
}

const notification_timers: Record<number, number> = {}

export function doNotification(
  container: HTMLElement,
  type: string,
  nid: number,
  title: string,
  message: string,
  timeout: number | null,
  icon: string[] | null,
  actions: string[] | null,
  callbacks?: NotificationCallbacks
): HTMLElement {
  console.debug('doNotification', type, nid, title, message, timeout, icon, actions, callbacks)

  const nID = `notification${nid}`
  const a = document.createElement('div')
  a.id = nID
  a.className = `alert ${type}`

  if (icon) {
    const img = document.createElement('img')
    img.className = 'notification_icon'
    img.id = `notification_icon${nID}`
    a.appendChild(img)
  }

  const titleSpan = document.createElement('span')
  titleSpan.className = 'title'
  titleSpan.textContent = title
  a.appendChild(titleSpan)

  const msgSpan = document.createElement('span')
  msgSpan.className = 'message'
  msgSpan.textContent = message
  a.appendChild(msgSpan)

  const dismiss = document.createElement('div')
  dismiss.className = 'dismiss'
  dismiss.innerHTML = '&#215;'
  a.appendChild(dismiss)

  if (actions) {
    const buttonsDiv = document.createElement('div')
    buttonsDiv.className = 'notification_buttons'
    for (let index = 0; index < actions.length; index += 2) {
      const action_id = actions[index]
      const action_label = actions[index + 1]
      const btn = document.createElement('div')
      btn.className = 'notification_button'
      btn.id = `notification${action_id}`
      btn.textContent = action_label
      btn.addEventListener('click', () => {
        closeNotification(container, nid)
        if (callbacks?.onAction) callbacks.onAction(nid, action_id)
        if (callbacks?.onClose) callbacks.onClose(nid, 3, 'user clicked action')
      })
      buttonsDiv.appendChild(btn)
    }
    a.appendChild(buttonsDiv)
  }

  container.prepend(a)

  if (icon) {
    const encoding = icon[0]
    const img_data = icon[3] as any
    if (encoding === 'png') {
      const source = `data:image/png;base64,${uint8ArrayToBase64(new Uint8Array(img_data))}`
      const imgEl = document.getElementById(`notification_icon${nID}`) as HTMLImageElement
      if (imgEl) imgEl.src = source
    }
  }

  dismiss.addEventListener('click', () => {
    cancelNotificationTimer(nid)
    a.classList.remove('visible')
    a.classList.add('hidden')
    a.addEventListener('transitionend', () => {
      a.dispatchEvent(new Event('dismissed'))
      a.remove()
    })
    if (callbacks?.onClose) callbacks.onClose(nid, 3, 'user clicked dismiss')
  })

  setTimeout(() => a.classList.add('visible'), 1)

  if (timeout) {
    (a as any)._timeLeft = timeout
    notification_timers[nid] = window.setInterval(() => {
      const tleft = (a as any)._timeLeft - 1
      if ((a as any)._timeLeft === 0) {
        dismiss.click()
        if (callbacks?.onClose) callbacks.onClose(nid, 1, 'timeout')
      } else {
        const secEl = a.querySelector('sec')
        if (secEl) secEl.textContent = String(tleft)
        ;(a as any)._timeLeft = tleft
      }
    }, 1000)
  }

  return a
}

export function cancelNotificationTimer(nid: number): void {
  const timer = notification_timers[nid]
  if (timer) {
    window.clearInterval(timer)
    delete notification_timers[nid]
  }
}

export function cancelNotificationTimers(): void {
  for (const nid in notification_timers) {
    cancelNotificationTimer(Number(nid))
  }
}

export function closeNotification(container: HTMLElement, nid: number): void {
  cancelNotificationTimer(nid)
  const nID = `notification${nid}`
  const el = container.querySelector(`#${CSS.escape(nID)}`) as HTMLElement
  if (el) {
    const dismiss = el.querySelector('.dismiss') as HTMLElement
    if (dismiss) dismiss.click()
  }
}

export function clearNotifications(container: HTMLElement): void {
  cancelNotificationTimers()
  const dismissButtons = container.querySelectorAll('.dismiss')
  dismissButtons.forEach((btn) => (btn as HTMLElement).click())
}

export function removeNotifications(container: HTMLElement): void {
  cancelNotificationTimers()
  container.innerHTML = ''
}

function uint8ArrayToBase64(uintArray: Uint8Array): string {
  let s = ''
  const skip = 10400
  for (let i = 0, len = uintArray.length; i < len; i += skip) {
    const end = Math.min(i + skip, len)
    s += String.fromCharCode(...uintArray.subarray(i, end))
  }
  return window.btoa(s)
}
