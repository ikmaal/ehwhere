/** Stops iOS Safari permission sheets when Maps (or others) call requestPermission on motion APIs. */
export function blockDeviceOrientationPermissionPrompt() {
  if (typeof window === 'undefined') return

  type PermissionRequest = () => Promise<PermissionState>

  const orientationEvent = window.DeviceOrientationEvent as
    | (typeof DeviceOrientationEvent & { requestPermission?: PermissionRequest })
    | undefined

  if (orientationEvent?.requestPermission) {
    orientationEvent.requestPermission = () => Promise.resolve('denied')
  }

  const motionEvent = window.DeviceMotionEvent as
    | (typeof DeviceMotionEvent & { requestPermission?: PermissionRequest })
    | undefined

  if (motionEvent?.requestPermission) {
    motionEvent.requestPermission = () => Promise.resolve('denied')
  }
}