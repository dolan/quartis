import type { GamepadLike } from './GamepadAdapter.ts';

interface UsbEndpointLike {
  endpointNumber: number;
  direction: 'in' | 'out';
  type: 'bulk' | 'interrupt' | 'isochronous';
}

interface UsbAlternateLike {
  interfaceClass: number;
  interfaceSubclass: number;
  interfaceProtocol: number;
  endpoints: UsbEndpointLike[];
}

interface UsbInterfaceLike {
  interfaceNumber: number;
  alternates: UsbAlternateLike[];
}

interface UsbConfigurationLike {
  interfaces: UsbInterfaceLike[];
}

interface UsbDeviceLike {
  vendorId: number;
  productId: number;
  productName?: string;
  manufacturerName?: string;
  opened: boolean;
  configuration: UsbConfigurationLike | null;
  open(): Promise<void>;
  close(): Promise<void>;
  selectConfiguration(configurationValue: number): Promise<void>;
  claimInterface(interfaceNumber: number): Promise<void>;
  releaseInterface?(interfaceNumber: number): Promise<void>;
  transferIn(
    endpointNumber: number,
    length: number,
  ): Promise<{ status: string; data?: DataView }>;
  transferOut(endpointNumber: number, data: BufferSource): Promise<{ status: string }>;
}

interface NavigatorUsbLike {
  requestDevice(options: {
    filters: Array<{ vendorId: number; productId?: number }>;
  }): Promise<UsbDeviceLike>;
  getDevices(): Promise<UsbDeviceLike[]>;
  addEventListener?(type: string, listener: (ev: { device?: UsbDeviceLike }) => void): void;
  removeEventListener?(type: string, listener: (ev: { device?: UsbDeviceLike }) => void): void;
}

function getNavigatorUsb(): NavigatorUsbLike | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as unknown as { usb?: NavigatorUsbLike };
  return nav.usb ?? null;
}

export function isWebUsbSupported(): boolean {
  return getNavigatorUsb() !== null;
}

function normalizeAxisInt16(raw: number): number {
  return raw < 0 ? raw / 32768 : raw / 32767;
}

/**
 * Parses a standard 20-byte Microsoft Xbox 360 wired USB XInput report into a
 * W3C 'standard' GamepadLike snapshot.
 *
 * Byte 0: 0x00 (report type), Byte 1: 0x14 (length 20)
 * Byte 2: D-Pad (0x01 U, 0x02 D, 0x04 L, 0x08 R), Start (0x10), Back (0x20), LS (0x40), RS (0x80)
 * Byte 3: LB (0x01), RB (0x02), Guide (0x04), A (0x10), B (0x20), X (0x40), Y (0x80)
 * Byte 4-5: LT / RT (0..255)
 * Byte 6-13: LX, LY, RX, RY (Int16 LE; XInput Y is +up, negated to match W3C -up)
 */
export function parseXbox360Report(
  data: DataView,
  deviceName = 'Xbox 360 Controller (WebUSB)',
): GamepadLike | null {
  if (data.byteLength < 14) return null;
  if (data.getUint8(0) !== 0x00 || data.getUint8(1) < 0x14) return null;

  const b2 = data.getUint8(2);
  const b3 = data.getUint8(3);
  const lt = data.getUint8(4) / 255;
  const rt = data.getUint8(5) / 255;

  const lx = normalizeAxisInt16(data.getInt16(6, true));
  const ly = -normalizeAxisInt16(data.getInt16(8, true));
  const rx = normalizeAxisInt16(data.getInt16(10, true));
  const ry = -normalizeAxisInt16(data.getInt16(12, true));

  const btn = (pressed: boolean, value?: number) => ({
    pressed,
    value: value !== undefined ? value : pressed ? 1 : 0,
  });

  // W3C Standard Gamepad button order (0..16)
  const buttons = [
    btn((b3 & 0x10) !== 0), // 0: A
    btn((b3 & 0x20) !== 0), // 1: B
    btn((b3 & 0x40) !== 0), // 2: X
    btn((b3 & 0x80) !== 0), // 3: Y
    btn((b3 & 0x01) !== 0), // 4: LB
    btn((b3 & 0x02) !== 0), // 5: RB
    btn(lt > 0.15, lt), // 6: LT
    btn(rt > 0.15, rt), // 7: RT
    btn((b2 & 0x20) !== 0), // 8: Back
    btn((b2 & 0x10) !== 0), // 9: Start
    btn((b2 & 0x40) !== 0), // 10: LS
    btn((b2 & 0x80) !== 0), // 11: RS
    btn((b2 & 0x01) !== 0), // 12: D-Pad Up
    btn((b2 & 0x02) !== 0), // 13: D-Pad Down
    btn((b2 & 0x04) !== 0), // 14: D-Pad Left
    btn((b2 & 0x08) !== 0), // 15: D-Pad Right
    btn((b3 & 0x04) !== 0), // 16: Guide
  ];

  return {
    id: deviceName,
    connected: true,
    mapping: 'standard',
    buttons,
    axes: [lx, ly, rx, ry],
  };
}

/**
 * Parses a Microsoft GIP (Gaming Input Protocol) 18-byte gamepad input report (0x20),
 * used by PowerA Enhanced Wired Xbox controllers (e.g. Model 1505660-01, VID 0x20d6)
 * as well as official Xbox One / Xbox Series wired USB controllers.
 *
 * Byte 0: 0x20 (GIP Gamepad Input Report)
 * Byte 4 (LSB): 0x04 Menu/Start, 0x08 View/Back, 0x10 A, 0x20 B, 0x40 X, 0x80 Y
 * Byte 5 (MSB): 0x01 D-Up, 0x02 D-Down, 0x04 D-Left, 0x08 D-Right, 0x10 LB, 0x20 RB, 0x40 LS, 0x80 RS
 * Bytes 6-7: LT (uint16 LE, 0..1023), Bytes 8-9: RT (uint16 LE, 0..1023)
 * Bytes 10-17: LX, LY, RX, RY (int16 LE; GIP Y is +up, negated to match W3C -up)
 */
export function parseXboxGipReport(
  data: DataView,
  deviceName = 'Xbox / PowerA Controller (WebUSB GIP)',
): GamepadLike | null {
  if (data.byteLength < 18) return null;
  if (data.getUint8(0) !== 0x20) return null;

  const b4 = data.getUint8(4);
  const b5 = data.getUint8(5);
  const lt = Math.min(1, data.getUint16(6, true) / 1023);
  const rt = Math.min(1, data.getUint16(8, true) / 1023);

  const lx = normalizeAxisInt16(data.getInt16(10, true));
  const ly = -normalizeAxisInt16(data.getInt16(12, true));
  const rx = normalizeAxisInt16(data.getInt16(14, true));
  const ry = -normalizeAxisInt16(data.getInt16(16, true));

  const btn = (pressed: boolean, value?: number) => ({
    pressed,
    value: value !== undefined ? value : pressed ? 1 : 0,
  });

  const buttons = [
    btn((b4 & 0x10) !== 0), // 0: A
    btn((b4 & 0x20) !== 0), // 1: B
    btn((b4 & 0x40) !== 0), // 2: X
    btn((b4 & 0x80) !== 0), // 3: Y
    btn((b5 & 0x10) !== 0), // 4: LB
    btn((b5 & 0x20) !== 0), // 5: RB
    btn(lt > 0.15, lt), // 6: LT
    btn(rt > 0.15, rt), // 7: RT
    btn((b4 & 0x08) !== 0), // 8: View / Back
    btn((b4 & 0x04) !== 0), // 9: Menu / Start
    btn((b5 & 0x40) !== 0), // 10: LS
    btn((b5 & 0x80) !== 0), // 11: RS
    btn((b5 & 0x01) !== 0), // 12: D-Pad Up
    btn((b5 & 0x02) !== 0), // 13: D-Pad Down
    btn((b5 & 0x04) !== 0), // 14: D-Pad Left
    btn((b5 & 0x08) !== 0), // 15: D-Pad Right
    btn(false), // 16: Guide (sent on separate 0x07 GIP report)
  ];

  return {
    id: deviceName,
    connected: true,
    mapping: 'standard',
    buttons,
    axes: [lx, ly, rx, ry],
  };
}

/**
 * Parses either an Xbox One / PowerA GIP (0x20) report OR an Xbox 360 XInput (0x00 0x14) report.
 */
export function parseXboxUsbReport(data: DataView, deviceName: string): GamepadLike | null {
  if (data.byteLength < 2) return null;
  const cmd = data.getUint8(0);
  if (cmd === 0x20) {
    return parseXboxGipReport(data, deviceName);
  }
  if (cmd === 0x00 && data.getUint8(1) >= 0x14) {
    return parseXbox360Report(data, deviceName);
  }
  return null;
}

const SUPPORTED_XBOX_USB_VENDORS = new Set([
  0x20d6, // PowerA (e.g. Model 1505660-01 Enhanced Wired Xbox Controller)
  0x045e, // Microsoft (Xbox 360 / Xbox One / Xbox Series)
  0x0e6f, // PDP / Performance Designed Products (Xbox GIP)
  0x0f0d, // HORI (Xbox GIP)
  0x24c6, // PowerA / BDA legacy VID
]);

/**
 * Direct Chrome WebUSB driver for official Microsoft Xbox 360 wired controllers (045e:028e),
 * enabling plug-and-play USB-C use on macOS without installing any third-party OS drivers.
 */
export class WebUsbXbox360Driver {
  private device: UsbDeviceLike | null = null;
  private claimedInterface: number | null = null;
  private latestState: GamepadLike | null = null;
  private hasReceivedReport = false;
  private reading = false;
  private onStatusChange: ((connectedName: string | null) => void) | null = null;
  private readonly onUsbConnectBound: () => void;
  private readonly onUsbDisconnectBound: (ev: { device?: UsbDeviceLike }) => void;

  constructor(onStatusChange?: (connectedName: string | null) => void) {
    this.onStatusChange = onStatusChange ?? null;
    this.onUsbConnectBound = () => {
      if (!this.device) {
        void this.tryAutoConnect();
      }
    };
    this.onUsbDisconnectBound = (ev) => {
      if (this.device && ev.device === this.device) {
        this.handleDisconnect();
      }
    };
    const usb = getNavigatorUsb();
    usb?.addEventListener?.('connect', this.onUsbConnectBound);
    usb?.addEventListener?.('disconnect', this.onUsbDisconnectBound);
  }

  destroy(): void {
    this.reading = false;
    const usb = getNavigatorUsb();
    usb?.removeEventListener?.('connect', this.onUsbConnectBound);
    usb?.removeEventListener?.('disconnect', this.onUsbDisconnectBound);
    const dev = this.device;
    const iface = this.claimedInterface;
    this.device = null;
    this.claimedInterface = null;
    this.latestState = null;
    this.hasReceivedReport = false;
    if (dev?.opened) {
      const release =
        iface !== null && typeof dev.releaseInterface === 'function'
          ? dev.releaseInterface(iface).catch(() => {})
          : Promise.resolve();
      void release.then(() => dev.close().catch(() => {}));
    }
  }

  /**
   * Returns the live WebUSB gamepad snapshot. If a native browser Gamepad is also
   * active and WebUSB has not yet received an input report, returns null so WebUSB
   * never masks a working native Gamepad API controller.
   */
  getGamepad(hasBrowserGamepad = false): GamepadLike | null {
    if (!this.latestState) return null;
    if (hasBrowserGamepad && !this.hasReceivedReport) return null;
    return this.latestState;
  }

  isConnected(): boolean {
    return this.latestState !== null;
  }

  /**
   * Attempts silent reconnect to a previously authorized Xbox 360 USB controller.
   */
  async tryAutoConnect(): Promise<boolean> {
    const usb = getNavigatorUsb();
    if (!usb || this.device) return false;
    try {
      const devices = await usb.getDevices();
      const xbox = devices.find((d) => SUPPORTED_XBOX_USB_VENDORS.has(d.vendorId));
      if (!xbox) return false;
      return await this.attachDevice(xbox);
    } catch {
      return false;
    }
  }

  /**
   * Prompts Chrome's USB picker (must be called from a user click) to connect a wired
   * PowerA (0x20d6), Microsoft Xbox (0x045e), PDP (0x0e6f), or HORI (0x0f0d) controller.
   */
  async requestAndConnect(): Promise<{ ok: true; name: string } | { ok: false; error: string }> {
    const usb = getNavigatorUsb();
    if (!usb) {
      return { ok: false, error: 'WebUSB is only available in Chromium/Chrome over localhost or HTTPS.' };
    }

    try {
      const device = await usb.requestDevice({
        filters: [
          { vendorId: 0x20d6 }, // PowerA (Model 1505660-01 Enhanced Wired Xbox Controller)
          { vendorId: 0x045e }, // Microsoft (Xbox 360 / Xbox One / Xbox Series)
          { vendorId: 0x0e6f }, // PDP Licensed Xbox Controllers
          { vendorId: 0x0f0d }, // HORI Licensed Xbox Controllers
          { vendorId: 0x24c6 }, // PowerA / BDA Legacy
        ],
      });
      const ok = await this.attachDevice(device);
      if (!ok) {
        return {
          ok: false,
          error: 'Could not claim Xbox USB interface — close other Quartis tabs or replug USB.',
        };
      }
      return { ok: true, name: this.latestState?.id ?? 'Xbox Controller (WebUSB)' };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'USB device selection cancelled.';
      return { ok: false, error: msg };
    }
  }

  private async attachDevice(device: UsbDeviceLike): Promise<boolean> {
    try {
      // Stop any stale read loop before (re)attaching
      if (this.device) {
        const oldDev = this.device;
        const oldIface = this.claimedInterface;
        this.reading = false;
        this.device = null;
        this.claimedInterface = null;
        if (oldDev !== device && oldDev.opened) {
          if (oldIface !== null && typeof oldDev.releaseInterface === 'function') {
            await oldDev.releaseInterface(oldIface).catch(() => {});
          }
          await oldDev.close().catch(() => {});
        }
      }
      if (!device.opened) {
        await device.open();
      }
      if (!device.configuration) {
        await device.selectConfiguration(1);
      }
      const config = device.configuration;
      if (!config) return false;

      // Locate either Xbox GIP (class 0xff / subclass 0x47 / proto 0xd0)
      // or Xbox 360 XInput (class 0xff / subclass 0x5d / proto 0x01) interrupt interface
      let targetIface: UsbInterfaceLike | null = null;
      let inEp: UsbEndpointLike | null = null;
      let outEp: UsbEndpointLike | null = null;
      let isGip = device.vendorId === 0x20d6;

      for (const iface of config.interfaces) {
        for (const alt of iface.alternates) {
          const candidateIn = alt.endpoints.find(
            (ep) => ep.direction === 'in' && ep.type === 'interrupt',
          );
          if (candidateIn) {
            targetIface = iface;
            inEp = candidateIn;
            outEp =
              alt.endpoints.find((ep) => ep.direction === 'out' && ep.type === 'interrupt') ?? null;
            if (alt.interfaceClass === 0xff && alt.interfaceSubclass === 0x47) {
              isGip = true;
              break;
            }
            if (alt.interfaceClass === 0xff && alt.interfaceSubclass === 0x5d) {
              isGip = false;
              break;
            }
          }
        }
        if (targetIface && inEp) break;
      }

      if (!targetIface || !inEp) return false;

      await device.claimInterface(targetIface.interfaceNumber);
      this.claimedInterface = targetIface.interfaceNumber;
      this.hasReceivedReport = false;

      // Wake / initialize controller LED & input stream
      if (outEp) {
        try {
          if (isGip) {
            // GIP Power-On (0x05 0x20 0x00 0x01 0x00) + Solid Guide LED (0x0a 0x20 0x01 0x03 0x00 0x01 0x14)
            await device.transferOut(
              outEp.endpointNumber,
              new Uint8Array([0x05, 0x20, 0x00, 0x01, 0x00]),
            );
            await device.transferOut(
              outEp.endpointNumber,
              new Uint8Array([0x0a, 0x20, 0x01, 0x03, 0x00, 0x01, 0x14]),
            );
          } else {
            // Xbox 360 XInput solid Player 1 green LED ring
            await device.transferOut(outEp.endpointNumber, new Uint8Array([0x01, 0x03, 0x06]));
          }
        } catch {
          // Non-fatal if LED/init packet is ignored
        }
      }

      const name = device.productName
        ? `${device.productName} (WebUSB)`
        : isGip
          ? 'PowerA / Xbox Controller (WebUSB)'
          : 'Xbox 360 Controller (WebUSB)';

      this.device = device;
      this.latestState = {
        id: name,
        connected: true,
        mapping: 'standard',
        buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
        axes: [0, 0, 0, 0],
      };
      this.onStatusChange?.(name);
      this.startReadLoop(device, inEp.endpointNumber, outEp?.endpointNumber ?? null, isGip, name);
      return true;
    } catch {
      this.handleDisconnect();
      return false;
    }
  }

  private startReadLoop(
    device: UsbDeviceLike,
    endpointIn: number,
    endpointOut: number | null,
    isGip: boolean,
    deviceName: string,
  ): void {
    this.reading = true;
    let gipSeq = 2;
    const pump = async () => {
      while (this.reading && this.device === device && device.opened) {
        try {
          const res = await device.transferIn(endpointIn, 64);
          if (res.status === 'ok' && res.data && res.data.byteLength >= 2) {
            const cmd = res.data.getUint8(0);
            const flags = res.data.getUint8(1);
            // Acknowledge GIP packets that request an ACK (flags bit 0x10) so Series/PowerA pads keep streaming
            if (isGip && endpointOut !== null && (flags & 0x10) !== 0 && res.data.byteLength >= 4) {
              const seq = res.data.getUint8(2);
              const payloadLen = res.data.getUint8(3);
              try {
                await device.transferOut(
                  endpointOut,
                  new Uint8Array([0x01, 0x20, seq, 0x09, 0x00, cmd, 0x20, payloadLen, 0x00, 0x00, 0x00, 0x00, 0x00]),
                );
              } catch {
                // Ignore
              }
            }
            // If a GIP controller sends an announce/status packet (0x02) on wake, re-send power-on
            if (isGip && cmd === 0x02 && endpointOut !== null) {
              try {
                await device.transferOut(
                  endpointOut,
                  new Uint8Array([0x05, 0x20, gipSeq++ & 0xff, 0x01, 0x00]),
                );
              } catch {
                // Ignore
              }
              continue;
            }
            const parsed = parseXboxUsbReport(res.data, deviceName);
            if (parsed) {
              this.hasReceivedReport = true;
              this.latestState = parsed;
            }
          }
        } catch {
          this.handleDisconnect();
          break;
        }
      }
    };
    void pump();
  }

  private handleDisconnect(): void {
    const wasConnected = this.latestState !== null;
    this.reading = false;
    this.device = null;
    this.claimedInterface = null;
    this.latestState = null;
    this.hasReceivedReport = false;
    if (wasConnected) {
      this.onStatusChange?.(null);
    }
  }
}
