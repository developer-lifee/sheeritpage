# -*- coding: utf-8 -*-
"""
SheerIT Autonomous Terminal Firmware - Production Engine v2.8.2
Display: 320x480 Full Display edge-to-edge (MADCTL = 0x80), single-row SPI scanline + cache de cabecera + barras de senal
Network: Hibrido Wi-Fi 2.4 GHz (ESP8684 AT+SLEEP=1) + 4G LTE (setModemFun(4) con Wi-Fi) + Portal con escaneo y QR Wi-Fi
Power & OTA: pm.autosleep(1), power_save opcional por comercio, alertas bateria/volumen por voz, historial 10 pagos, OTA SHA-256 + rollback
"""
import sys
import gc
import uos
import utime
import ujson
import ubinascii
from misc import Power
try:
    import uhashlib
except:
    try:
        import hashlib as uhashlib
    except:
        uhashlib = None

FW_VERSION = "2.8.16"

C_BG   = 0xFFFF
C_INK  = 0x0000
C_BAR  = 0x10E5
C_CYAN = 0x4F3D
C_TEAL = 0x0390
C_RED  = 0xF800
C_GRY  = 0x8410
C_YEL  = 0xFFE0

FONT = {
    'H': [0,0,66,66,66,66,126,66,66,66,0,0],
    'A': [0,0,16,48,40,72,120,68,68,132,0,0],
    'R': [0,0,120,68,68,68,120,76,68,68,0,0],
    'O': [0,0,28,34,65,65,65,65,34,28,0,0],
    'L': [0,0,64,64,64,64,64,64,64,124,0,0],
    'D': [0,0,120,68,66,66,66,66,68,120,0,0],
    'S': [0,0,60,66,64,60,2,2,66,60,0,0],
    'E': [0,0,126,64,64,120,64,64,64,126,0,0],
    'I': [0,0,124,16,16,16,16,16,16,124,0,0],
    'T': [0,0,126,16,16,16,16,16,16,16,0,0],
    'C': [0,0,60,66,64,64,64,64,66,60,0,0],
    'P': [0,0,120,68,68,120,64,64,64,64,0,0],
    'G': [0,0,60,66,64,78,66,66,66,60,0,0],
    'U': [0,0,66,66,66,66,66,66,66,60,0,0],
    'V': [0,0,66,66,66,66,66,36,36,24,0,0],
    'B': [0,0,120,68,68,120,68,68,68,120,0,0],
    'M': [0,0,130,198,170,146,130,130,130,130,0,0],
    'N': [0,0,130,194,162,146,138,134,130,130,0,0],
    'W': [0,0,130,130,130,146,146,170,198,130,0,0],
    'F': [0,0,126,64,64,120,64,64,64,64,0,0],
    'Y': [0,0,66,66,66,36,24,24,24,24,0,0],
    'Q': [0,0,60,66,66,66,66,74,68,58,0,0],
    'K': [0,0,68,72,80,112,80,72,68,68,0,0],
    'X': [0,0,68,72,40,48,48,40,72,68,0,0],
    'Z': [0,0,124,4,8,16,32,64,124,124,0,0],
    'J': [0,0,8,8,8,8,8,72,72,48,0,0],
    '0': [0,0,60,66,74,82,98,66,66,60,0,0],
    '1': [0,0,16,48,16,16,16,16,16,124,0,0],
    '2': [0,0,60,66,2,4,24,32,64,126,0,0],
    '3': [0,0,60,66,2,28,2,2,66,60,0,0],
    '4': [0,0,8,24,40,72,126,8,8,8,0,0],
    '5': [0,0,126,64,120,2,2,2,66,60,0,0],
    '6': [0,0,60,66,64,124,66,66,66,60,0,0],
    '7': [0,0,126,2,4,8,16,32,32,32,0,0],
    '8': [0,0,60,66,66,60,66,66,66,60,0,0],
    '9': [0,0,60,66,66,66,62,2,66,60,0,0],
    '%': [0,0,98,100,8,16,32,70,70,0,0,0],
    '$': [0,16,60,82,80,60,18,18,60,16,0,0],
    ',': [0,0,0,0,0,0,0,0,48,48,16,32],
    ':': [0,0,0,48,48,0,0,48,48,0,0,0],
    '/': [0,0,2,4,8,16,32,64,128,0,0,0],
    ' ': [0,0,0,0,0,0,0,0,0,0,0,0],
    '-': [0,0,0,0,0,126,0,0,0,0,0,0],
    '.': [0,0,0,0,0,0,0,0,0,48,48,0],
    '=': [0,0,0,0,126,0,126,0,0,0,0,0],
    '+': [0,0,0,16,16,124,16,16,0,0,0,0],
    '~': [12,24,48,112,254,28,24,48,96,64,0,0],
}

LOGO_RLE = "dgAFAUcAAgEKAgMBPgACARACAgE6AAIBFQIBATcAAQEYAgEBNQABAQ0CAwEKAgEBMwABAQwCBgEKAgEBMQABAQwCCAEKAjAAAQEMAgoBAwIEAQICAQEvAAEBDAIEAQEABQEBAgIBAwICAQICLgABAQwCAwEFAAUBAQIDAAECAgEBAi4AAQEMAgIBBwADAQECBQABAgIBLQACAQwCAgEHAAMBAQIGAAIBLQABAQ0CAgEHAAMBAQIGAAIBLAACAQ0CAgEHAAMBAQIFAAECAgEsAAIBDQICAQcABAEBAgQAAQICASwAAgEOAgEBBwAFAQMCAwEtAAIBDgIBAQcACwEsAAMBDgIBAQgACQEtAAMBDwIBAQgACAEtAAMBDwICAQgABQEvAAMBEAIBATwABAEQAgEBPAADARECAQE7AAMBEQIBATsABAEMAgYBOwADAQoCCQE6AAQBBwIFAQMCBAE6AAQBBQIEAQECBQABAgMBOQAEAQYCAgEBAgcAAQIDATkABAEEAgIBAQIJAAQBOAAFAQMCAgEBAgkAAQICAQECAQE4AAUBAgICAQoAAQICAQICAQE4AAgBCgABAgIBAwIBATcACAEBAgkAAQICAQQCAQE3AAcBAQIJAAIBBgIBATcABwEBAgcAAQICAQYCAgE3AAcBAgIDAAICAgEIAgEBOAAJAQECBAEKAgEBOAANAQsCAQE4AAoBDgIBATgABQESAgEBOQAFARICAQE5AAUBEQIBAToABAESAgEBOQAFARECAQE6AAUBEQIBAToABAERAgEBOwAEARECOwAFARACAQE7AAQBEAIBATsABQEPAgEBPAAEAQ8CAQEqAAMBDwAEAQ8CAQEoAAcBDQAFAQ4CAQEnAAQBAQIEAQwABQEOAgEBJwACAQECAwABAgIBDQAEAQ4CAQEmAAIBAQIFAAECAgEMAAQBDgInAAEBAQIHAAECAQEMAAQBDgInAAEBAQIHAAECAQEMAAQBDQIBASYAAgEBAgcAAQICAQsABAENAgEBJgACAQECBwABAgIBCgAEAQ0CAQEnAAMBAQIFAAECAQEBAgIBCQAEAQ0CAQEnAAQBAgIBAAICAQECAgIBCAAFAQwCAQEoAAMBAQIGAQMCAgEGAAUBDQIBASkAAgEKAg0BDAICASkAAwEKAgsBDAICASoABAEKAggBDQICASwABAEdAgMBLQAEARoCBAEuAAUBFwIFATAABwESAgUBMwAJAQsCCAE2ABgBOQAVAT0AEAFEAAkBxwA="

QR_ROWS = [
    533057407, 273953857, 390160733, 392010077, 390611805, 274426177, 534074751, 923136,
    528201898, 213206897, 242542000, 244408570, 343709708, 328418289, 484261372, 355612466,
    418684428, 305385077, 318519572, 369697666, 316968951, 1792287, 534559580, 273363730,
    391948790, 391864205, 391181566, 274280810, 534416092
]

WIFI_QR_SIZE = 29
WIFI_QR_ROWS_HEX = [
    "fe89b3f8","82c0ca08","baf1f2e8","ba608ae8","bab3cae8","8201ca08","feaaabf8","0065b000",
    "9fecbcb8","2d64e270","aeed1e88","881d37d0","ba8d6890","e967b788","cf3d9568","708131d8",
    "233be780","a1c731c0","e611ef78","f5d2acb8","c67fbff0","008ac8d8","fe8b0ac0","82aab8d8",
    "baf6dfe8","ba80c960","ba0c0c58","8210ef20","fe8a67f0"
]

POWER_PINS = {}
lcd = None
aud = None
wifi_pin = None
led_pin = None
lcd_bl_pin = None
led_red_pin = None
led_green_pin = None
led_blue_pin = None
top_bl_pin = None
wifi_blk_pin = None
esp_pwr_pin = None
usb_mod = None
wifi_u = None
wifi_wl = None
pm_mod = None
wifi_lock_depth = 0
UART_CLS = None
Pin_CLS = None

class _DummyLock:
    def acquire(self): pass
    def release(self): pass

try:
    import _thread
    ui_lock = _thread.allocate_lock()
    HAS_THREAD = True
except:
    ui_lock = _DummyLock()
    HAS_THREAD = False

imei = "869947082415144"
vol = 11
last_activity_ms = 0
is_dimmed = False
is_screen_off = False
boot_bl_ready = False
is_first_sync = True
last_net_mode = ""
modem_4g_off = False
wifi_ready = False
wifi_connected = False
wifi_rssi = -100
last_wifi_try_ms = 0
boot_reason_str = "0"
in_portal = False
in_low_batt = False
in_history = False
hist_idx = 0
hist_expire_ms = 0
hist_step = 0
hist_repeat = False
hist_exit_requested = False
low_batt_warned = False
crit_batt_warned = False
was_charging = None
usb_alert_due = False
vol_voice_due_ms = 0
ota_confirmed = False
boot_start_ms = 0
portal_cancel = False
portal_abort_sta = False
use_wait_fallback = False

BOOT_MS = 0
GRACE_MS = 1500
last_play = 0
key_down_ms = {}
woke_skip = {}
portal_requested = False
portal_welcome = False
screen_off_requested = False
wake_requested = False
history_requested = False
header_dirty = False
maint_due = False
vol_changed = False
key_log_dirty = False
kp_needs_pin_reassert = False
pk_down_ms = 0
pk_handled = False
pk_toggle_requested = False
power_off_requested = False
last_hdr_state = None
btn_pins = {}
btn_base = {}
hold_timer = None
maint_timer = None

CURRENT_CONFIG = {
    "business_name": "SIN VINCULAR",
    "phone_key": "",
    "configured": False,
    "volume": 11,
    "imei": imei,
    "qr_size": 0,
    "qr_rows_hex": [],
    "activation_qr_size": 0,
    "activation_qr_rows_hex": [],
    "config_hash": "",
    "last_payment_id": "",
    "last_payment_amount": 0,
    "payment_history": [],
    "wifi_ssid": "",
    "wifi_pass": "",
    "power_save": False
}

def signal_ui():
    pass

def fill_rect(x1, y1, x2, y2, color):
    global last_hdr_state
    if y1 < 35:
        last_hdr_state = None
    w = x2 - x1 + 1
    hi, lo = (color >> 8) & 0xFF, color & 0xFF
    h_total = y2 - y1 + 1
    step = 16 if h_total >= 16 else h_total
    buf = bytearray([lo, hi] * (w * step))
    y = y1
    while y <= y2:
        rem = y2 - y + 1
        if rem >= step:
            try:
                lcd.lcd_write(buf, x1, y, x2, y + step - 1)
            except:
                pass
            y += step
        else:
            tail = bytearray([lo, hi] * (w * rem))
            try:
                lcd.lcd_write(tail, x1, y, x2, y2)
            except:
                pass
            break

def draw_str(x, y, text, fg, bg, scale=1):
    cx = x
    hi_f, lo_f = (fg >> 8) & 0xFF, fg & 0xFF
    hi_b, lo_b = (bg >> 8) & 0xFF, bg & 0xFF
    on_mod = bytearray([lo_f, hi_f] * scale)
    off_mod = bytearray([lo_b, hi_b] * scale)
    cw = 8 * scale
    for ch in text.upper():
        bitmap = FONT.get(ch, [0] * 12)
        cy = y
        for row in bitmap:
            line = bytearray()
            for b in range(7, -1, -1):
                line.extend(on_mod if (row >> b) & 1 else off_mod)
            for _ in range(scale):
                try:
                    lcd.lcd_write(line, cx, cy, cx + cw - 1, cy)
                except:
                    pass
                cy += 1
        cx += cw

def draw_centered_str(y, text, fg, bg, scale=1):
    w = len(text) * 8 * scale
    x = max(4, (320 - w) // 2)
    draw_str(x, y, text, fg, bg, scale)

def draw_sheerit_logo(start_x, start_y, bg_col=C_BG):
    try:
        raw = ubinascii.a2b_base64(LOGO_RLE)
        fg_col = C_BG if bg_col == C_BAR else C_INK
        color_map = {0: bg_col, 1: fg_col, 2: C_CYAN}
        cur_x = start_x
        cur_y = start_y
        end_x = start_x + 80
        buf = bytearray()
        for i in range(0, len(raw), 2):
            count = raw[i]
            c_val = color_map.get(raw[i + 1], bg_col)
            hi, lo = (c_val >> 8) & 0xFF, c_val & 0xFF
            pix = bytearray([lo, hi])
            for _ in range(count):
                buf.extend(pix)
                cur_x += 1
                if cur_x == end_x:
                    try: lcd.lcd_write(buf, start_x, cur_y, end_x - 1, cur_y)
                    except: pass
                    buf = bytearray()
                    cur_x = start_x
                    cur_y += 1
    except:
        pass

def set_backlight(on):
    if lcd_bl_pin is not None:
        try:
            lcd_bl_pin.write(1 if on else 0)
        except:
            pass

def show_splash():
    global boot_bl_ready
    fill_rect(0, 0, 319, 479, C_BAR)
    fill_rect(0, 0, 319, 5, C_CYAN)
    fill_rect(0, 474, 319, 479, C_CYAN)
    draw_sheerit_logo(120, 130, bg_col=C_BAR)
    draw_centered_str(232, "SHEERIT", C_CYAN, C_BAR, scale=3)
    draw_centered_str(278, "SHEERIT.CO", C_BG, C_BAR, scale=1)
    draw_centered_str(308, "INICIANDO...", C_TEAL, C_BAR, scale=1)
    boot_bl_ready = True
    set_backlight(True)
    try: lcd.lcd_brightness(2)
    except: pass
    utime.sleep_ms(600)

def save_config():
    try:
        with open('/usr/config.json', 'w') as f:
            ujson.dump(CURRENT_CONFIG, f)
    except:
        pass

def get_batt_pct():
    try:
        v = Power.getVbatt()
        if v >= 4150: return 100
        if v <= 3400: return 10
        return min(100, max(5, int((v - 3400) * 90 / (4150 - 3400) + 10)))
    except:
        return 75

def get_signal_csq():
    if modem_4g_off:
        return -1
    try:
        import net
        v = net.csqQueryPoll()
        if isinstance(v, int) and 0 <= v <= 31:
            return v
    except:
        pass
    return -1

def draw_signal_bars(x, y, bars, active_col):
    heights = (4, 7, 10, 13)
    for i in range(4):
        h = heights[i]
        col = active_col if i < bars else C_GRY
        bx = x + i * 5
        by = y + 13 - h
        fill_rect(bx, by, bx + 2, y + 13, col)

def draw_speaker_icon(x, y, col):
    fill_rect(x, y + 4, x + 2, y + 8, col)
    fill_rect(x + 3, y + 3, x + 4, y + 9, col)
    fill_rect(x + 5, y + 1, x + 6, y + 11, col)
    fill_rect(x + 8, y + 4, x + 9, y + 8, col)
    fill_rect(x + 11, y + 2, x + 11, y + 10, col)

def draw_battery_icon(x, y, pct, charging):
    outline = C_YEL if charging else C_BG
    fill_rect(x, y, x + 20, y + 1, outline)
    fill_rect(x, y + 10, x + 20, y + 11, outline)
    fill_rect(x, y, x + 1, y + 11, outline)
    fill_rect(x + 19, y, x + 20, y + 11, outline)
    fill_rect(x + 21, y + 3, x + 22, y + 8, outline)
    fill_col = C_YEL if charging else (C_RED if pct <= 15 else C_CYAN)
    fw = max(1, min(15, int((pct * 15) // 100)))
    fill_rect(x + 3, y + 3, x + 2 + fw, y + 8, fill_col)

def draw_m_badge(x, y, fill_col=C_TEAL, txt_col=C_BG):
    fill_rect(x + 2, y, x + 15, y + 15, fill_col)
    fill_rect(x, y + 2, x + 17, y + 13, fill_col)
    draw_str(x + 5, y + 2, "M", txt_col, fill_col, scale=1)

def draw_m_hint(y, prefix, suffix, txt_col=C_GRY, bg_col=C_BG):
    pw = len(prefix) * 8
    sw = len(suffix) * 8
    total_w = pw + 18 + sw
    sx = max(4, (320 - total_w) // 2)
    if prefix:
        draw_str(sx, y + 2, prefix, txt_col, bg_col, scale=1)
    draw_m_badge(sx + pw, y, fill_col=C_TEAL, txt_col=C_BG)
    if suffix:
        draw_str(sx + pw + 18, y + 2, suffix, txt_col, bg_col, scale=1)

def _update_header_locked(vol_val, vol_only=False):
    global last_hdr_state
    if is_screen_off or in_low_batt:
        return
    if vol_only and last_hdr_state is not None:
        if last_hdr_state[1] == vol_val:
            return
        draw_str(90, 10, str(vol_val) + (" " if vol_val < 10 else ""), C_BG, C_BAR, scale=1)
        last_hdr_state = (last_hdr_state[0], vol_val, last_hdr_state[2], last_hdr_state[3], last_hdr_state[4])
        return
    csq = get_signal_csq()
    bars = 0
    if last_net_mode == "WIFI" and wifi_connected:
        net_lbl = "WIFI"
        r = wifi_rssi
        if r >= -60:
            bars = 4
        elif r >= -70:
            bars = 3
        elif r >= -80:
            bars = 2
        else:
            bars = 1
    elif 1 <= csq <= 31:
        net_lbl = "4G"
        if csq >= 20:
            bars = 4
        elif csq >= 14:
            bars = 3
        elif csq >= 8:
            bars = 2
        else:
            bars = 1
    else:
        net_lbl = "SIN RED"
    pct_int = get_batt_pct()
    pct_text = str(pct_int) + "%"
    charging = False
    try:
        if usb_mod and usb_mod.getStatus() == 1:
            charging = True
    except:
        pass
    hdr_state = (net_lbl, vol_val, pct_text, charging, bars)
    if hdr_state == last_hdr_state:
        return
    fill_rect(0, 0, 319, 34, C_BAR)
    if net_lbl == "WIFI":
        draw_str(6, 10, net_lbl, C_CYAN, C_BAR, scale=1)
        draw_signal_bars(42, 10, bars, C_CYAN)
    elif net_lbl == "4G":
        draw_str(6, 10, net_lbl, C_BG, C_BAR, scale=1)
        draw_signal_bars(28, 10, bars, C_BG)
    else:
        draw_str(6, 10, net_lbl, C_RED, C_BAR, scale=1)
    draw_speaker_icon(74, 11, C_BG)
    draw_str(90, 10, str(vol_val) + (" " if vol_val < 10 else ""), C_BG, C_BAR, scale=1)
    draw_str(132, 10, "SHEERIT", C_CYAN, C_BAR, scale=1)
    draw_battery_icon(240, 11, pct_int, charging)
    draw_str(268, 10, pct_text, C_YEL if charging else C_BG, C_BAR, scale=1)
    last_hdr_state = hdr_state

def update_header(vol_val, vol_only=False):
    ui_lock.acquire()
    try:
        _update_header_locked(vol_val, vol_only=vol_only)
    finally:
        ui_lock.release()

def draw_qr(start_x, start_y, scale=6, fg=C_INK, bg=C_BG):
    hi_fg, lo_fg = (fg >> 8) & 0xFF, fg & 0xFF
    hi_bg, lo_bg = (bg >> 8) & 0xFF, bg & 0xFF
    on_mod = bytearray([lo_fg, hi_fg] * scale)
    off_mod = bytearray([lo_bg, hi_bg] * scale)
    qr_len = len(QR_ROWS)
    cur_y = start_y
    end_x = start_x + (qr_len * scale) - 1
    for r_val in QR_ROWS:
        line = bytearray()
        for c in range(qr_len - 1, -1, -1):
            is_black = (r_val >> c) & 1
            line.extend(on_mod if is_black else off_mod)
        for _ in range(scale):
            try: lcd.lcd_write(line, start_x, cur_y, end_x, cur_y)
            except: pass
            cur_y += 1

def draw_qr_hex(rows_hex, qr_size, center_y=80):
    if not rows_hex or not qr_size:
        draw_qr(73, center_y, scale=6, fg=C_INK, bg=C_BG)
        return center_y + (len(QR_ROWS) * 6)
    scale = max(2, min(7, 270 // qr_size))
    total_w = qr_size * scale
    start_x = max(4, (320 - total_w) // 2)
    hi_fg, lo_fg = (C_INK >> 8) & 0xFF, C_INK & 0xFF
    hi_bg, lo_bg = (C_BG >> 8) & 0xFF, C_BG & 0xFF
    on_mod = bytearray([lo_fg, hi_fg] * scale)
    off_mod = bytearray([lo_bg, hi_bg] * scale)
    cur_y = center_y
    end_x = start_x + total_w - 1
    for h_row in rows_hex:
        line = bytearray()
        col = 0
        for ch in h_row:
            nib = int(ch, 16)
            for b in range(3, -1, -1):
                if col >= qr_size:
                    break
                is_black = (nib >> b) & 1
                line.extend(on_mod if is_black else off_mod)
                col += 1
        for _ in range(scale):
            try: lcd.lcd_write(line, start_x, cur_y, end_x, cur_y)
            except: pass
            cur_y += 1
    return cur_y

def _render_screen_locked(cfg):
    if is_screen_off or in_low_batt:
        return
    fill_rect(0, 0, 319, 479, C_BG)
    _update_header_locked(vol)
    fill_rect(0, 440, 319, 479, C_BAR)
    fill_rect(0, 436, 319, 439, C_CYAN)
    draw_centered_str(452, "SHEERIT.CO", C_BG, C_BAR, scale=1)

    is_ready = cfg.get("configured", False)
    b_name = cfg.get("business_name", "SIN VINCULAR").strip()
    p_key = cfg.get("phone_key", "").strip()

    if is_ready and b_name != "SIN VINCULAR":
        q_rows = cfg.get("qr_rows_hex", [])
        q_size = cfg.get("qr_size", 0)
        if q_size >= 50:
            draw_centered_str(42, b_name, C_INK, C_BG, scale=2)
            qr_bottom = draw_qr_hex(q_rows, q_size, center_y=74)
            draw_centered_str(qr_bottom + 14, p_key, C_INK, C_BG, scale=2)
            draw_centered_str(qr_bottom + 52, "LLAVE BRE-B / NEQUI", C_INK, C_BG, scale=1)
            draw_centered_str(qr_bottom + 74, "ESCANEAME PARA PAGAR", C_INK, C_BG, scale=1)
        else:
            n_scale = 3 if len(b_name) <= 12 else 2
            n_y = 50 if n_scale == 3 else 55
            draw_centered_str(n_y, b_name, C_INK, C_BG, scale=n_scale)
            draw_qr_hex(q_rows, q_size, center_y=90)
            draw_centered_str(305, p_key, C_INK, C_BG, scale=2)
            draw_centered_str(345, "PAGOS NEQUI Y BRE-B", C_INK, C_BG, scale=1)
            draw_centered_str(370, "COMERCIO VERIFICADO", C_TEAL, C_BG, scale=1)
            draw_centered_str(395, "ESCANEAME PARA PAGAR", C_INK, C_BG, scale=1)
    else:
        draw_centered_str(50, "ACTIVA TU SOUNDBOX", C_BAR, C_BG, scale=2)
        act_rows = cfg.get("activation_qr_rows_hex", [])
        act_size = cfg.get("activation_qr_size", 0)
        if act_rows and act_size:
            draw_qr_hex(act_rows, act_size, center_y=85)
        else:
            draw_qr(73, 85, scale=6, fg=C_INK, bg=C_BG)
        draw_centered_str(300, "VINCULA EN SHEERIT.CO", C_TEAL, C_BG, scale=1)
        draw_centered_str(326, "ESCANEA CON TU CELULAR", C_INK, C_BG, scale=1)
        draw_centered_str(356, "ID: " + imei, C_INK, C_BG, scale=1)
        draw_centered_str(384, "LISTO PARA ACTIVAR", C_TEAL, C_BG, scale=1)
    draw_m_hint(410, "MANTEN ", " PARA WIFI", C_GRY, C_BG)

def render_screen(cfg):
    ui_lock.acquire()
    try:
        _render_screen_locked(cfg)
    finally:
        ui_lock.release()

def _wake_display_locked():
    global last_activity_ms, is_dimmed, is_screen_off, last_hdr_state
    last_activity_ms = utime.ticks_ms()
    if in_low_batt:
        return
    if is_screen_off:
        is_screen_off = False
        is_dimmed = False
        last_hdr_state = None
        try:
            lcd.lcd_display_on()
            lcd.lcd_brightness(2)
        except:
            pass
        set_backlight(True)
        _render_screen_locked(CURRENT_CONFIG)
    elif is_dimmed:
        try: lcd.lcd_brightness(2)
        except: pass
        is_dimmed = False

def wake_display():
    ui_lock.acquire()
    try:
        _wake_display_locked()
    finally:
        ui_lock.release()

def turn_off_screen():
    global is_screen_off, is_dimmed
    ui_lock.acquire()
    try:
        is_screen_off = True
        is_dimmed = False
        set_backlight(False)
        try:
            lcd.lcd_brightness(0)
            lcd.lcd_display_off()
        except:
            pass
    finally:
        ui_lock.release()

def on_power_key(st):
    global pk_down_ms, pk_handled, pk_toggle_requested, last_activity_ms, portal_cancel
    try:
        now = utime.ticks_ms()
        if utime.ticks_diff(now, BOOT_MS) < GRACE_MS:
            return
        if in_portal:
            if st == 0:
                portal_cancel = True
                pk_down_ms = 0
                pk_handled = False
                last_activity_ms = now
            return
        if st == 1:
            pk_down_ms = now
            pk_handled = False
            last_activity_ms = now
        elif st == 0:
            if pk_down_ms > 0:
                if not pk_handled:
                    pk_toggle_requested = True
                pk_down_ms = 0
                pk_handled = False
            else:
                pk_toggle_requested = True
                last_activity_ms = now
    except:
        pass

def do_clean_power_off():
    ui_lock.acquire()
    try:
        try:
            lcd.lcd_display_on()
            lcd.lcd_brightness(2)
            fill_rect(10, 140, 309, 280, C_BAR)
            draw_centered_str(195, "APAGANDO...", C_CYAN, C_BAR, scale=2)
        except:
            pass
    finally:
        ui_lock.release()
    try:
        aud.setVolume(vol)
        aud.aud_tone_play(16, 120)
    except:
        pass
    save_config()
    utime.sleep_ms(600)
    try: lcd.lcd_brightness(0)
    except: pass
    try: lcd.lcd_display_off()
    except: pass
    try:
        if wifi_pin is not None: wifi_pin.write(1)
    except: pass
    set_backlight(False)
    try:
        if led_pin is not None: led_pin.write(0)
    except: pass
    for p_off in (led_red_pin, led_green_pin, led_blue_pin, top_bl_pin):
        if p_off is not None:
            try: p_off.write(0)
            except: pass
    try: Power.powerDown()
    except: pass

def power_rails_off():
    try: Power.camVDD2V8Enable(0)
    except: pass
    if esp_pwr_pin is not None:
        try: esp_pwr_pin.write(0)
        except: pass
    set_backlight(False)
    if led_pin is not None:
        try: led_pin.write(0)
        except: pass
    for p_obj in POWER_PINS.values():
        try: p_obj.write(0)
        except: pass

def power_rails_on():
    try: Power.camVDD2V8Enable(1)
    except: pass
    if wifi_blk_pin is not None:
        try: wifi_blk_pin.write(0)
        except: pass
    if led_pin is not None:
        try: led_pin.write(1)
        except: pass
    set_backlight(boot_bl_ready and (not is_screen_off) and (not in_low_batt))
    if esp_pwr_pin is not None:
        try: esp_pwr_pin.write(1)
        except: pass
    for p_obj in POWER_PINS.values():
        try: p_obj.write(1)
        except: pass

def update_charge_led():
    charging = False
    try:
        if usb_mod and usb_mod.getStatus() == 1:
            charging = True
    except:
        pass
    try:
        vb = Power.getVbatt()
    except:
        vb = 3800
    if led_pin is not None:
        try: led_pin.write((1 if charging else 0) if in_low_batt else 1)
        except: pass
    set_backlight(boot_bl_ready and (not is_screen_off) and (not in_low_batt))
    if led_blue_pin is not None:
        try: led_blue_pin.write(0)
        except: pass
    if top_bl_pin is not None:
        try: top_bl_pin.write(0)
        except: pass
    if charging:
        r_val = 0 if vb >= 4120 else 1
        g_val = 1 if vb >= 4120 else 0
    else:
        r_val = 1 if (in_low_batt or vb <= 3500) else 0
        g_val = 0
    if led_red_pin is not None:
        try: led_red_pin.write(r_val)
        except: pass
    if led_green_pin is not None:
        try: led_green_pin.write(g_val)
        except: pass

def log_power_event(tag):
    try:
        vb = Power.getVbatt()
        mf = -1
        try: mf = gc.mem_free()
        except: pass
        try:
            if 'power.log' in uos.listdir('/usr') and uos.stat('/usr/power.log')[6] > 4096:
                uos.remove('/usr/power.log')
        except: pass
        with open('/usr/power.log', 'a') as lf:
            lf.write(str(utime.ticks_ms()) + "|" + tag + "|vb=" + str(vb) + "|mem=" + str(mf) + "\n")
    except:
        pass

def get_boot_reason():
    try: return str(Power.powerReason())
    except: return "0"

def get_mem_free():
    try: return int(gc.mem_free())
    except: return -1

def sanitize_hash(h):
    out = ""
    for ch in str(h or ""):
        if ("0" <= ch <= "9") or ("a" <= ch <= "f") or ("A" <= ch <= "F"):
            out += ch
    return out

def fmt_cop(amount):
    s = str(int(amount or 0))
    parts = []
    while len(s) > 3:
        parts.insert(0, s[-3:])
        s = s[:-3]
    parts.insert(0, s)
    return "$" + ".".join(parts)

def parse_ver_tuple(v):
    out = []
    for part in str(v or "").split("."):
        digits = ""
        for ch in part:
            if "0" <= ch <= "9":
                digits += ch
            else:
                break
        out.append(int(digits) if digits else 0)
    while len(out) < 3:
        out.append(0)
    return tuple(out[:3])

def is_newer_version(remote_ver, local_ver):
    if not remote_ver:
        return False
    return parse_ver_tuple(remote_ver) > parse_ver_tuple(local_ver)

def wifi_lock():
    global wifi_lock_depth
    wifi_lock_depth += 1
    if wifi_lock_depth == 1 and pm_mod and wifi_wl is not None:
        try: pm_mod.wakelock_lock(wifi_wl)
        except: pass

def wifi_unlock():
    global wifi_lock_depth
    if wifi_lock_depth > 0:
        wifi_lock_depth -= 1
    if wifi_lock_depth == 0 and pm_mod and wifi_wl is not None:
        try: pm_mod.wakelock_unlock(wifi_wl)
        except: pass

def at_esc(s):
    return str(s).replace("\\", "\\\\").replace('"', '\\"').replace(",", "\\,")

def wifi_uart():
    global wifi_u
    if wifi_u is None:
        wifi_u = UART_CLS(UART_CLS.UART2, 115200, 8, 0, 1, 0)
    return wifi_u

def at_cmd(cmd, ms=800):
    u = wifi_uart()
    while u.any() > 0:
        u.read(u.any())
    if isinstance(cmd, str):
        cmd = cmd.encode("utf-8")
    u.write(cmd + b"\r\n")
    buf = bytearray()
    st = utime.ticks_ms()
    while utime.ticks_diff(utime.ticks_ms(), st) < ms:
        if portal_abort_sta or in_low_batt:
            break
        n = u.any()
        if n > 0:
            buf.extend(u.read(n))
            if b"\r\nOK\r\n" in buf or b"\r\nERROR\r\n" in buf or b"\r\nFAIL\r\n" in buf or b"ALREADY CONNECTED" in buf:
                utime.sleep_ms(15)
                if u.any() > 0:
                    buf.extend(u.read(u.any()))
                break
        else:
            utime.sleep_ms(15)
    return bytes(buf).decode("utf-8", "ignore")

def _ensure_esp_rails(force=False):
    global wifi_blk_pin, led_pin, esp_pwr_pin
    try: Power.camVDD2V8Enable(1)
    except: pass
    if Pin_CLS is not None and (force or kp_needs_pin_reassert or wifi_blk_pin is None or led_pin is None or esp_pwr_pin is None):
        try: wifi_blk_pin = Pin_CLS(22, Pin_CLS.OUT, Pin_CLS.PULL_DISABLE, 0)
        except: pass
        try: led_pin = Pin_CLS(21, Pin_CLS.OUT, Pin_CLS.PULL_DISABLE, 1)
        except: pass
        try: esp_pwr_pin = Pin_CLS(24, Pin_CLS.OUT, Pin_CLS.PULL_DISABLE, 1)
        except: pass

def wifi_wake():
    global wifi_ready, wifi_u, kp_needs_pin_reassert
    _ensure_esp_rails()
    u = wifi_uart()
    if wifi_ready and "OK" in at_cmd(b"AT", 350):
        return True
    for attempt in range(2):
        if attempt == 1:
            kp_needs_pin_reassert = True
            try: u.close()
            except: pass
            wifi_u = UART_CLS(UART_CLS.UART2, 115200, 8, 0, 1, 0)
            u = wifi_u
            _ensure_esp_rails(force=True)
        wifi_pin.write(1)
        utime.sleep_ms(100)
        while u.any() > 0:
            u.read(u.any())
        wifi_pin.write(0)
        buf = bytearray()
        st = utime.ticks_ms()
        while utime.ticks_diff(utime.ticks_ms(), st) < 1500:
            n = u.any()
            if n > 0:
                buf.extend(u.read(n))
                if b"ready" in buf:
                    break
            utime.sleep_ms(20)
        if b"ready" in buf or "OK" in at_cmd(b"AT", 400):
            break
    at_cmd(b"ATE0", 400)
    at_cmd(b"AT+SLEEP=0", 400)
    at_cmd(b"AT+SYSMSG=3", 300)
    at_cmd(b"AT+CWRECONNCFG=0,0", 400)
    at_cmd(b"AT+CWSTAPROTO=7", 350)
    at_cmd(b"AT+CIPRECVMODE=1", 400)
    at_cmd(b"AT+CIPMUX=0", 400)
    wifi_ready = "OK" in at_cmd(b"AT", 400)
    return wifi_ready

def enter_low_batt_charge_mode(resume_mv=3250):
    global in_low_batt, wifi_ready, wifi_connected, modem_4g_off, is_screen_off, is_dimmed
    in_low_batt = True
    turn_off_screen()
    if wifi_pin is not None:
        try: wifi_pin.write(1)
        except: pass
    wifi_ready = False
    wifi_connected = False
    try:
        import net
        net.setModemFun(0)
        modem_4g_off = True
    except:
        pass
    power_rails_off()
    if pm_mod:
        try: pm_mod.autosleep(1)
        except: pass
    while Power.getVbatt() < resume_mv:
        update_charge_led()
        utime.sleep(10)
    log_power_event("LOW_BATT_RESUME")
    utime.sleep(1)
    Power.powerRestart()

def maybe_power_save_4g():
    global modem_4g_off
    if modem_4g_off or not wifi_connected:
        return
    try:
        import net
        net.setModemFun(4)
        modem_4g_off = True
    except:
        pass

def ensure_4g_awake():
    global modem_4g_off
    try:
        import sim
        if sim.getStatus() != 1:
            if not modem_4g_off:
                try:
                    import net
                    net.setModemFun(4)
                    modem_4g_off = True
                except:
                    pass
            return False
        if modem_4g_off:
            import net, dataCall
            net.setModemFun(1)
            modem_4g_off = False
            wt = utime.ticks_ms()
            while utime.ticks_diff(utime.ticks_ms(), wt) < 2500:
                info = dataCall.getInfo(1, 0)
                if isinstance(info, tuple) and len(info) >= 3 and isinstance(info[2], list) and info[2][2] != "0.0.0.0":
                    break
                utime.sleep_ms(200)
        return True
    except:
        return not modem_4g_off

def wifi_query_rssi():
    global wifi_rssi
    try:
        jr = at_cmd(b"AT+CWJAP?", 350)
        for ln in jr.splitlines():
            if "+CWJAP:" in ln and "," in ln:
                pos = ln.rfind('"')
                tail = ln[pos + 1:] if pos >= 0 else ln.split(":", 1)[1]
                parts = tail.split(",")
                idx = 2 if pos >= 0 else 3
                if len(parts) > idx:
                    val = int(parts[idx].strip())
                    if -120 <= val <= -1:
                        wifi_rssi = val
                        return
                for tok in parts:
                    try:
                        v = int(tok.strip())
                        if -120 <= v <= -1:
                            wifi_rssi = v
                            return
                    except:
                        pass
                return
    except:
        pass

def wifi_connect(ssid, pwd, timeout_ms=15500):
    global wifi_connected
    if not ssid:
        wifi_connected = False
        return False
    if not wifi_wake():
        wifi_connected = False
        return False
    # Si ya esta conectado/conectando al mismo SSID guardado, esperar IP sin cortar la sesion
    st_r = at_cmd(b"AT+CWSTATE?", 400)
    if ('"' + ssid + '"') in st_r:
        if "+CWSTATE:2" in st_r:
            wifi_query_rssi()
            wifi_connected = True
            maybe_power_save_4g()
            return True
        if "+CWSTATE:1" in st_r or "+CWSTATE:3" in st_r:
            wt = utime.ticks_ms()
            while utime.ticks_diff(utime.ticks_ms(), wt) < 4500:
                utime.sleep_ms(300)
                st_r = at_cmd(b"AT+CWSTATE?", 400)
                if "+CWSTATE:2" in st_r:
                    wifi_query_rssi()
                    wifi_connected = True
                    maybe_power_save_4g()
                    return True
                if "+CWSTATE:4" in st_r:
                    break

    at_cmd(b"AT+SLEEP=0", 300)
    at_cmd(b"AT+CWRECONNCFG=0,0", 400)
    rm = at_cmd(b"AT+CWMODE=1,0", 600)
    if "ERROR" in rm:
        at_cmd(b"AT+CWMODE=1", 600)
    at_cmd(b"AT+CWQAP", 500)
    cmd = 'AT+CWJAP="' + at_esc(ssid) + '","' + at_esc(pwd) + '"'
    res = at_cmd(cmd, timeout_ms)
    if "OK" in res or "+CWSTATE:2" in at_cmd(b"AT+CWSTATE?", 400):
        wifi_query_rssi()
        at_cmd(b"AT+SLEEP=1", 300)
        wifi_connected = True
        maybe_power_save_4g()
        return True
    wifi_connected = False
    return False

def wifi_ensure_connected():
    global wifi_connected, last_wifi_try_ms
    ssid = CURRENT_CONFIG.get("wifi_ssid", "")
    if not ssid:
        wifi_connected = False
        return False
    wifi_lock()
    try:
        if wifi_wake():
            st_r = at_cmd(b"AT+CWSTATE?", 400)
            if "+CWSTATE:2" in st_r and ('"' + ssid + '"') in st_r:
                wifi_query_rssi()
                wifi_connected = True
                maybe_power_save_4g()
                return True
        now = utime.ticks_ms()
        if wifi_connected or last_wifi_try_ms == 0 or utime.ticks_diff(now, last_wifi_try_ms) > 25000:
            last_wifi_try_ms = now
            return wifi_connect(ssid, CURRENT_CONFIG.get("wifi_pass", ""))
        return False
    finally:
        wifi_unlock()

def parse_url(url):
    scheme = "https"
    rest = url
    if "://" in url:
        scheme, rest = url.split("://", 1)
        scheme = scheme.lower()
    if "/" in rest:
        host_port, path = rest.split("/", 1)
        path = "/" + path
    else:
        host_port, path = rest, "/"
    port = 443 if scheme == "https" else 80
    host = host_port
    if ":" in host_port:
        host, ps = host_port.split(":", 1)
        port = int(ps)
    return scheme, host, port, path

def wifi_recv_chunk(req_len=2048):
    u = wifi_uart()
    while u.any() > 0:
        u.read(u.any())
    u.write(("AT+CIPRECVDATA=" + str(req_len) + "\r\n").encode("utf-8"))
    buf = bytearray()
    st = utime.ticks_ms()
    data_len = -1
    sep_pos = -1
    while utime.ticks_diff(utime.ticks_ms(), st) < 1600:
        n = u.any()
        if n > 0:
            buf.extend(u.read(n))
            if sep_pos < 0:
                raw_b = bytes(buf)
                p = raw_b.find(b"+CIPRECVDATA")
                if p >= 0:
                    sub = raw_b[p + 12:p + 28]
                    if sub[:1] in (b":", b","):
                        rest = sub[1:]
                        for delim in (b",", b":"):
                            dpos = rest.find(delim)
                            if dpos > 0:
                                try:
                                    data_len = int(rest[:dpos].decode())
                                    sep_pos = p + 12 + 1 + dpos
                                    break
                                except:
                                    pass
                elif b"\r\nERROR\r\n" in buf:
                    break
            if sep_pos >= 0 and len(buf) >= sep_pos + 1 + data_len + 6:
                break
        else:
            utime.sleep_ms(6)
    raw = bytes(buf)
    if sep_pos >= 0 and data_len >= 0:
        return raw[sep_pos + 1:sep_pos + 1 + data_len]
    return b""

def wifi_http_get(url, save_path=None, timeout_ms=12000, wait_mode=False):
    global wifi_connected
    wifi_lock()
    try:
        if in_portal or in_low_batt:
            return 0, b""
        if not wifi_ensure_connected():
            return 0, b""
        scheme, host, port, path = parse_url(url)
        u = wifi_uart()
        wf = None
        try:
            at_cmd(b"AT+CIPMUX=0", 300)
            at_cmd(b"AT+CIPRECVMODE=1", 300)
            if scheme == "https":
                at_cmd(b"AT+CIPSSLCCONF=0", 300)
                at_cmd('AT+CIPSSLCSNI="' + host + '"', 300)
                proto = "SSL"
            else:
                proto = "TCP"
            rs = at_cmd('AT+CIPSTART="' + proto + '","' + host + '",' + str(port), 6000)
            if ("OK" not in rs) and ("ALREADY CONNECTED" not in rs):
                if "+CWSTATE:2" not in at_cmd(b"AT+CWSTATE?", 400):
                    wifi_connected = False
                return 0, b""

            req = ("GET " + path + " HTTP/1.0\r\nHost: " + host + "\r\nConnection: close\r\n\r\n").encode("utf-8")
            while u.any() > 0:
                u.read(u.any())
            u.write(("AT+CIPSEND=" + str(len(req)) + "\r\n").encode("utf-8"))
            pbuf = bytearray()
            st = utime.ticks_ms()
            got_p = False
            while utime.ticks_diff(utime.ticks_ms(), st) < 1200:
                if u.any() > 0:
                    pbuf.extend(u.read(u.any()))
                    if b">" in pbuf:
                        got_p = True
                        break
                utime.sleep_ms(10)
            if not got_p:
                return 0, b""

            u.write(req)
            sbuf = bytearray()
            st = utime.ticks_ms()
            while utime.ticks_diff(utime.ticks_ms(), st) < 2500:
                if u.any() > 0:
                    sbuf.extend(u.read(u.any()))
                    if b"SEND OK" in sbuf or b"ERROR" in sbuf:
                        break
                utime.sleep_ms(10)
            if b"SEND OK" not in sbuf:
                return 0, b""

            hdr_buf = bytearray()
            body_buf = bytearray() if save_path is None else None
            if save_path:
                wf = open(save_path, "wb")
            hdr_done = False
            status_code = 0
            content_len = -1
            total_body = 0
            idle_loops = 0
            dl_start = utime.ticks_ms()

            while utime.ticks_diff(utime.ticks_ms(), dl_start) < timeout_ms:
                if in_portal or in_low_batt:
                    return 0, b""
                rlen = at_cmd(b"AT+CIPRECVLEN?", 300)
                avail = 0
                for ln in rlen.split("\n"):
                    if "+CIPRECVLEN:" in ln:
                        try: avail = int(ln.split(":", 1)[1].split(",")[0].strip())
                        except: avail = 0
                if avail > 0:
                    idle_loops = 0
                    chunk = wifi_recv_chunk(min(2048, avail))
                    if chunk:
                        if not hdr_done:
                            hdr_buf.extend(chunk)
                            sep = bytes(hdr_buf).find(b"\r\n\r\n")
                            if sep >= 0:
                                hb = bytes(hdr_buf)[:sep].decode("utf-8", "ignore")
                                hlines = hb.split("\r\n")
                                try: status_code = int(hlines[0].split(" ")[1])
                                except: status_code = 0
                                for hl in hlines[1:]:
                                    if hl.lower().startswith("content-length:"):
                                        try: content_len = int(hl.split(":", 1)[1].strip())
                                        except: pass
                                body0 = bytes(hdr_buf)[sep + 4:]
                                if wf:
                                    wf.write(body0)
                                else:
                                    body_buf.extend(body0)
                                total_body += len(body0)
                                hdr_done = True
                                hdr_buf = bytearray()
                        else:
                            if wf:
                                wf.write(chunk)
                            else:
                                body_buf.extend(chunk)
                            total_body += len(chunk)
                        if content_len >= 0 and total_body >= content_len:
                            break
                    continue

                if hdr_done and content_len >= 0 and total_body >= content_len:
                    break
                cst = at_cmd(b"AT+CIPSTATE?", 250)
                if "+CIPSTATE:" not in cst:
                    if hdr_done or total_body > 0:
                        break
                    if wait_mode:
                        break
                idle_loops += 1
                if idle_loops > 60 and hdr_done and (content_len < 0 or total_body >= content_len):
                    break
                if wait_mode and (not hdr_done):
                    wifi_unlock()
                    try:
                        utime.sleep_ms(1500)
                    finally:
                        wifi_lock()
                else:
                    utime.sleep_ms(30)

            if save_path and content_len > 0 and total_body < content_len:
                return 0, b""
            return status_code, (b"" if save_path else bytes(body_buf))
        except:
            return 0, b""
        finally:
            if wf:
                try: wf.close()
                except: pass
            try: at_cmd(b"AT+CIPCLOSE", 250)
            except: pass
            gc.collect()
    finally:
        wifi_unlock()

def read_response_bytes(res):
    c = getattr(res, "content", None)
    if isinstance(c, (bytes, bytearray)):
        return bytes(c)
    if c is not None:
        buf = bytearray()
        for chunk in c:
            if chunk:
                buf.extend(chunk.encode("utf-8") if isinstance(chunk, str) else chunk)
        return bytes(buf)
    t = getattr(res, "text", None)
    if isinstance(t, str):
        return t.encode("utf-8")
    if t is not None:
        buf = bytearray()
        for chunk in t:
            if chunk:
                buf.extend(chunk.encode("utf-8") if isinstance(chunk, str) else chunk)
        return bytes(buf)
    return b""

def cloud_http_get(url, save_path=None, timeout_s=8, wait_mode=False):
    global last_net_mode
    if CURRENT_CONFIG.get("wifi_ssid", ""):
        wifi_tmo = max(52000, timeout_s * 1100) if wait_mode else max(8000, timeout_s * 1500)
        st_code, body = wifi_http_get(url, save_path=save_path, timeout_ms=wifi_tmo, wait_mode=wait_mode)
        if st_code > 0:
            last_net_mode = "WIFI"
            return st_code, body, "WIFI"
    if ensure_4g_awake():
        res = None
        try:
            import request
            res = request.get(url, timeout=timeout_s)
            sc = int(res.status_code)
            raw = read_response_bytes(res)
            if save_path and sc == 200:
                with open(save_path, "wb") as wf:
                    wf.write(raw)
                raw = b""
            if sc > 0:
                last_net_mode = "4G"
            return sc, raw, "4G"
        except:
            pass
        finally:
            if res:
                try: res.close()
                except: pass
            gc.collect()
    return 0, b"", ""

def play_chime(kind="ok"):
    try:
        if not aud:
            return
        aud.setVolume(vol)
        if kind in ("charger", "wifi_ok"):
            aud.aud_tone_play(14, 70)
            utime.sleep_ms(50)
            aud.aud_tone_play(16, 100)
        elif kind == "wifi_fail":
            aud.aud_tone_play(16, 80)
            utime.sleep_ms(50)
            aud.aud_tone_play(10, 120)
        elif kind == "low_batt":
            aud.aud_tone_play(10, 120)
            utime.sleep_ms(80)
            aud.aud_tone_play(10, 120)
        elif kind == "crit_batt":
            for _ in range(3):
                aud.aud_tone_play(10, 120)
                utime.sleep_ms(70)
        elif kind == "portal":
            aud.aud_tone_play(15, 90)
        elif kind == "empty":
            aud.aud_tone_play(12, 60)
            utime.sleep_ms(50)
            aud.aud_tone_play(12, 60)
        else:
            aud.aud_tone_play(16, 80)
    except:
        pass

def speak_text(msg):
    play_chime("ok")

def _is_valid_wav(path):
    try:
        fsize = uos.stat(path)[6]
        if fsize < 1000:
            return False
        with open(path, "rb") as f:
            h = f.read(12)
        if len(h) < 12 or h[:4] != b"RIFF" or h[8:12] != b"WAVE":
            return False
        riff_sz = h[4] | (h[5] << 8) | (h[6] << 16) | (h[7] << 24)
        return fsize >= (riff_sz + 8)
    except:
        return False

def play_voice_api(amount=0, fallback_text="", play_now=True):
    downloaded = False
    tmp_path = "/usr/last_pay.wav.tmp"
    try:
        url = "https://sheerit.co/api/soundbox/tts?amount=" + str(int(amount or 0))
        sc, _, _ = cloud_http_get(url, save_path=tmp_path, timeout_s=24)
        if sc == 200 and _is_valid_wav(tmp_path):
            if 'last_pay.wav' in uos.listdir('/usr'):
                try: uos.remove('/usr/last_pay.wav')
                except: pass
            uos.rename(tmp_path, '/usr/last_pay.wav')
            downloaded = True
        elif 'last_pay.wav.tmp' in uos.listdir('/usr'):
            try: uos.remove(tmp_path)
            except: pass
    except:
        pass
    if not play_now:
        return downloaded
    try:
        if _is_valid_wav('/usr/last_pay.wav'):
            aud.setVolume(vol)
            aud.play(2, 1, '/usr/last_pay.wav')
            return True
    except:
        pass
    if fallback_text:
        play_chime("ok")
    return False

def _wav_duration_ms(path):
    try:
        fsize = uos.stat(path)[6]
        with open(path, "rb") as f:
            h = f.read(32)
        if len(h) >= 32 and h[:4] == b"RIFF" and h[8:12] == b"WAVE":
            byte_rate = h[28] | (h[29] << 8) | (h[30] << 16) | (h[31] << 24)
            if byte_rate > 1000:
                return int(((fsize - 44) * 1000) // byte_rate)
    except:
        pass
    return 0

def _wait_audio_done(min_ms=5500, wav_path=None):
    wait_ms = min_ms
    if wav_path:
        d_ms = _wav_duration_ms(wav_path)
        if d_ms > 0:
            wait_ms = min(8500, max(min_ms, d_ms + 1200))
    utime.sleep_ms(wait_ms)

def announce_payment(amount):
    ui_lock.acquire()
    try:
        _wake_display_locked()
        try:
            fill_rect(10, 80, 309, 320, 0x07E0)
            draw_centered_str(140, "PAGO RECIBIDO", C_INK, 0x07E0, scale=2)
            draw_centered_str(190, fmt_cop(amount), C_INK, 0x07E0, scale=3)
            draw_centered_str(255, "NEQUI / BRE-B", C_INK, 0x07E0, scale=1)
        except:
            pass
    finally:
        ui_lock.release()
    wifi_lock()
    try:
        try: aud.stopAll()
        except: pass
        play_voice_api(amount, "Recibiste un pago de " + str(amount) + " pesos")
        _wait_audio_done(5500, '/usr/last_pay.wav')
    finally:
        wifi_unlock()
    render_screen(CURRENT_CONFIG)

def _hist_entry(item):
    if isinstance(item, dict):
        return int(item.get("a", 0) or 0), str(item.get("t", "") or "")
    try:
        return int(item or 0), ""
    except:
        return 0, ""

def render_history_screen():
    global hist_idx
    ui_lock.acquire()
    try:
        _wake_display_locked()
        hist = CURRENT_CONFIG.get("payment_history", [])
        n = len(hist)
        fill_rect(10, 56, 309, 392, C_BAR)
        fill_rect(14, 60, 305, 388, C_BG)
        if n == 0:
            draw_centered_str(80, "HISTORIAL", C_BAR, C_BG, scale=2)
            draw_centered_str(190, "SIN PAGOS AUN", C_GRY, C_BG, scale=2)
            draw_m_hint(356, "PRESIONA ", " PARA VOLVER", C_BAR, C_BG)
            return
        if hist_idx < 0:
            hist_idx = 0
        if hist_idx >= n:
            hist_idx = n - 1
        amt, hhmm = _hist_entry(hist[hist_idx])
        amt_s = fmt_cop(amt)
        draw_centered_str(74, "HISTORIAL " + str(hist_idx + 1) + "/" + str(n), C_BAR, C_BG, scale=2)
        sc = 3 if len(amt_s) <= 12 else 2
        draw_centered_str(125, amt_s, C_INK, C_BG, scale=sc)
        if hhmm:
            draw_centered_str(172, "HORA " + hhmm, C_BAR, C_BG, scale=1)
        y_p = 212
        for j in range(max(0, hist_idx - 1), min(n, hist_idx + 3)):
            a_j, t_j = _hist_entry(hist[j])
            lbl = str(j + 1) + ". " + fmt_cop(a_j) + ((" " + t_j) if t_j else "")
            col = C_RED if j == hist_idx else C_GRY
            draw_centered_str(y_p, lbl[:28], col, C_BG, scale=1)
            y_p += 26
        draw_m_hint(356, "VOL+/- VER  ", " VOLVER", C_BAR, C_BG)
    except:
        pass
    finally:
        ui_lock.release()

def speak_history_item(idx):
    hist = CURRENT_CONFIG.get("payment_history", [])
    if not hist:
        try: aud.stopAll()
        except: pass
        play_chime("empty")
        return
    if idx < 0:
        idx = 0
    if idx >= len(hist):
        idx = len(hist) - 1
    amt, _ = _hist_entry(hist[idx])
    try: aud.stopAll()
    except: pass
    if idx == 0 and _is_valid_wav('/usr/last_pay.wav'):
        try:
            aud.setVolume(vol)
            aud.play(2, 1, '/usr/last_pay.wav')
            return
        except:
            pass
    if amt > 0:
        play_voice_api(amount=amt, fallback_text="", play_now=True)
    else:
        play_chime("empty")

def check_battery_voice_alerts():
    global low_batt_warned, crit_batt_warned, was_charging
    if in_portal or in_history or in_low_batt:
        return
    charging = False
    try:
        if usb_mod and usb_mod.getStatus() == 1:
            charging = True
    except:
        pass
    pct = get_batt_pct()
    if was_charging is False and charging:
        low_batt_warned = False
        crit_batt_warned = False
        play_chime("charger")
    was_charging = charging
    if charging:
        return
    if pct <= 10 and (not crit_batt_warned):
        crit_batt_warned = True
        low_batt_warned = True
        play_chime("crit_batt")
    elif pct <= 15 and (not low_batt_warned):
        low_batt_warned = True
        play_chime("low_batt")
    elif pct >= 25:
        low_batt_warned = False
        crit_batt_warned = False

def _ota_rollback_now(reason="OTA_ROLLBACK"):
    try:
        files = uos.listdir('/usr')
        if 'ota_pending.flag' in files:
            try: uos.remove('/usr/ota_pending.flag')
            except: pass
        if 'main.py.bak' in files:
            if 'main.py' in files:
                try: uos.remove('/usr/main.py')
                except: pass
            uos.rename('/usr/main.py.bak', '/usr/main.py')
            log_power_event(reason)
            utime.sleep(1)
            Power.powerRestart()
    except:
        pass

def _ota_check_boot_rollback():
    try:
        files = uos.listdir('/usr')
        if 'ota_pending.flag' not in files:
            return
        n = 0
        try:
            with open('/usr/ota_pending.flag', 'r') as pf:
                n = int((pf.read() or "0").strip() or 0)
        except:
            n = 0
        if n >= 2 and ('main.py.bak' in files):
            _ota_rollback_now("OTA_ROLLBACK_BOOT")
        else:
            try:
                with open('/usr/ota_pending.flag', 'w') as pf:
                    pf.write(str(n + 1))
            except:
                pass
    except:
        pass

def _ota_confirm_healthy():
    global ota_confirmed
    if ota_confirmed:
        return
    ota_confirmed = True
    try:
        if 'ota_pending.flag' in uos.listdir('/usr'):
            uos.remove('/usr/ota_pending.flag')
    except:
        pass

def perform_ota_update(fw_url, expected_size, new_ver, expected_sha256=""):
    try:
        ui_lock.acquire()
        try:
            _wake_display_locked()
            fill_rect(10, 120, 309, 280, C_BAR)
            draw_centered_str(165, "ACTUALIZANDO OTA", C_CYAN, C_BAR, scale=2)
            draw_centered_str(215, "VERSION " + str(new_ver), C_BG, C_BAR, scale=1)
        finally:
            ui_lock.release()

        sc, _, _ = cloud_http_get(fw_url, save_path='/usr/main.py.new', timeout_s=30)
        if sc != 200 or ('main.py.new' not in uos.listdir('/usr')):
            render_screen(CURRENT_CONFIG)
            return False

        fsize = uos.stat('/usr/main.py.new')[6]
        if fsize < 5000 or (expected_size > 0 and fsize != expected_size):
            try: uos.remove('/usr/main.py.new')
            except: pass
            render_screen(CURRENT_CONFIG)
            return False

        has_fw = False
        has_run = False
        prev = b""
        sha_obj = None
        if uhashlib is not None:
            try: sha_obj = uhashlib.sha256()
            except: sha_obj = None
        with open('/usr/main.py.new', 'rb') as rf:
            while True:
                c = rf.read(1024)
                if not c:
                    break
                if sha_obj is not None:
                    try: sha_obj.update(c)
                    except: pass
                win = prev + c
                if b"FW_VERSION" in win:
                    has_fw = True
                if b"SHEERIT_OS_RUNNING" in win:
                    has_run = True
                prev = c[-64:]
        if (not has_fw) or (not has_run):
            try: uos.remove('/usr/main.py.new')
            except: pass
            render_screen(CURRENT_CONFIG)
            return False

        exp_hex = str(expected_sha256 or "").strip().lower()
        if len(exp_hex) == 64 and sha_obj is not None:
            try:
                got_hex = ubinascii.hexlify(sha_obj.digest()).decode().lower()
                if got_hex != exp_hex:
                    try: uos.remove('/usr/main.py.new')
                    except: pass
                    ui_lock.acquire()
                    try:
                        fill_rect(10, 120, 309, 280, C_BAR)
                        draw_centered_str(185, "OTA ERROR HASH", C_RED, C_BAR, scale=2)
                    finally:
                        ui_lock.release()
                    utime.sleep(2)
                    render_screen(CURRENT_CONFIG)
                    return False
            except:
                pass

        try:
            with open('/usr/ota_pending.flag', 'w') as pf:
                pf.write("0")
        except:
            pass
        files = uos.listdir('/usr')
        if 'main.py.bak' in files:
            try: uos.remove('/usr/main.py.bak')
            except: pass
        if 'main.py' in files:
            uos.rename('/usr/main.py', '/usr/main.py.bak')
        uos.rename('/usr/main.py.new', '/usr/main.py')
        utime.sleep(1)
        Power.powerRestart()
        return True
    except:
        render_screen(CURRENT_CONFIG)
        return False
    finally:
        gc.collect()

def url_decode(s):
    # No strip(): SSIDs can have trailing spaces (e.g. "ESTEBAN ")
    out = bytearray()
    i = 0
    n = len(s)
    while i < n:
        ch = s[i]
        if ch == "+":
            out.append(32)
            i += 1
        elif ch == "%" and i + 2 < n:
            try:
                out.append(int(s[i + 1:i + 3], 16))
                i += 3
                continue
            except:
                pass
            out.extend(ch.encode("utf-8"))
            i += 1
        else:
            out.extend(ch.encode("utf-8"))
            i += 1
    return bytes(out).decode("utf-8", "ignore")

def html_esc(s):
    return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;").replace("'", "&#39;")

def wifi_scan_ssids():
    seen = {}
    try:
        at_cmd(b"AT+CWMODE=1", 600)
        raw = at_cmd(b"AT+CWLAP", 4000)
        for ln in raw.splitlines():
            if "+CWLAP:" not in ln:
                continue
            q1 = ln.find('"')
            if q1 < 0:
                continue
            q2 = ln.find('"', q1 + 1)
            if q2 <= q1 + 1:
                continue
            ssid = ln[q1 + 1:q2]
            rssi = -99
            try:
                rest = ln[q2 + 2:]
                rssi = int(rest.split(",", 1)[0].strip())
            except:
                pass
            if ssid and (ssid not in seen or rssi > seen[ssid]):
                seen[ssid] = rssi
    except:
        pass
    nets = list(seen.items())
    nets.sort(key=lambda kv: -kv[1])
    return nets[:8]

def run_wifi_portal(welcome=False):
    global in_portal, in_history, portal_cancel, portal_abort_sta, wifi_connected, pk_toggle_requested, last_activity_ms
    in_portal = True
    in_history = False
    portal_cancel = False
    portal_abort_sta = True
    ui_lock.acquire()
    try:
        _wake_display_locked()
        fill_rect(0, 0, 319, 479, C_BG)
        fill_rect(0, 0, 319, 46, C_BAR)
        hdr_title = "BIENVENIDO SHEERIT" if welcome else "CONFIGURAR WI-FI"
        draw_centered_str(16, hdr_title, C_CYAN, C_BAR, scale=2)
        draw_centered_str(56, "1. ESCANEA PARA CONECTAR", C_INK, C_BG, scale=1)
        draw_qr_hex(WIFI_QR_ROWS_HEX, WIFI_QR_SIZE, center_y=84)
        draw_centered_str(276, "RED: SHEERIT-WIFI", C_BAR, C_BG, scale=1)
        draw_centered_str(298, "CLAVE: 12345678", C_GRY, C_BG, scale=1)
        draw_centered_str(330, "2. ABRE EN NAVEGADOR:", C_INK, C_BG, scale=1)
        draw_centered_str(354, "192.168.4.1", C_TEAL, C_BG, scale=2)
        draw_m_hint(404, "PRESIONA ", " PARA SALIR", C_GRY, C_BG)
        fill_rect(0, 440, 319, 479, C_BAR)
        fill_rect(0, 436, 319, 439, C_CYAN)
        draw_centered_str(452, "SHEERIT.CO", C_BG, C_BAR, scale=1)
    finally:
        ui_lock.release()

    play_chime("portal")
    saved_new = False
    nets = []
    wifi_lock()
    portal_abort_sta = False
    try:
        if wifi_wake():
            at_cmd(b"AT+SLEEP=0", 300)
            at_cmd(b"AT+CIPRECVMODE=0", 400)
            at_cmd(b"AT+CWQAP", 400)
            nets = wifi_scan_ssids()
            at_cmd(b"AT+CWMODE=2", 600)
            at_cmd(b'AT+CWSAP="SHEERIT-WIFI","12345678",6,3', 1000)
            at_cmd(b"AT+CIPMUX=1", 400)
            at_cmd(b"AT+CIPSERVER=1,80", 600)

            u = wifi_uart()
            rx = bytearray()
            st = utime.ticks_ms()
            while (not portal_cancel) and utime.ticks_diff(utime.ticks_ms(), st) < 180000:
                if pk_toggle_requested:
                    pk_toggle_requested = False
                    portal_cancel = True
                    break
                if utime.ticks_diff(utime.ticks_ms(), st) > 500:
                    for bp, po in btn_pins.items():
                        try:
                            if po.read() != btn_base.get(bp, 1):
                                portal_cancel = True
                                last_activity_ms = utime.ticks_ms()
                                break
                        except:
                            pass
                    if portal_cancel:
                        break
                if u.any() > 0:
                    rx.extend(u.read(u.any()))
                    raw_s = bytes(rx).decode("utf-8", "ignore")
                    idx = raw_s.find("+IPD,")
                    if idx >= 0 and "\r\n\r\n" in raw_s[idx:]:
                        hdr_line = raw_s[idx:].split("\n", 1)[0]
                        conn_id = "0"
                        try: conn_id = hdr_line.split(",")[1].strip()
                        except: pass
                        req_line = ""
                        for ln in raw_s[idx:].split("\r\n"):
                            if ln.startswith("GET "):
                                req_line = ln
                                break
                        rx = bytearray()
                        if req_line.startswith("GET /save?"):
                            qs = req_line.split(" ", 2)[1].split("?", 1)[1]
                            new_s, new_p = "", ""
                            for kv in qs.split("&"):
                                if kv.startswith("s="):
                                    new_s = url_decode(kv[2:])
                                elif kv.startswith("p="):
                                    new_p = url_decode(kv[2:])
                            if new_s:
                                CURRENT_CONFIG["wifi_ssid"] = new_s
                                CURRENT_CONFIG["wifi_pass"] = new_p
                                save_config()
                                saved_new = True
                            body_h = "<html><body style='font-family:sans-serif;text-align:center;padding:30px'><h2>Guardado</h2><p>Conectando SheerIT al Wi-Fi...</p></body></html>"
                        else:
                            cur_s = html_esc(CURRENT_CONFIG.get("wifi_ssid", ""))
                            btns = ""
                            for n_s, n_r in nets:
                                esc_s = html_esc(n_s)
                                btns += "<button type='button' onclick=\"var el=document.getElementById('s');el.value=this.dataset.s;document.getElementById('p').focus()\" data-s='" + esc_s + "' style='display:block;width:100%;text-align:left;padding:8px;margin:4px 0;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px'>" + esc_s + " (" + str(n_r) + ")</button>"
                            body_h = (
                                "<html><meta name='viewport' content='width=device-width,initial-scale=1'>"
                                "<body style='font-family:sans-serif;max-width:340px;margin:20px auto;padding:12px'>"
                                "<h2>SheerIT Wi-Fi 2.4G</h2>" + btns + "<form action='/save' method='get'>"
                                "SSID 2.4GHz:<br><input id='s' name='s' value='" + cur_s + "' style='width:100%;padding:8px;margin:6px 0'><br>"
                                "Clave:<br><input id='p' name='p' type='password' style='width:100%;padding:8px;margin:6px 0'><br>"
                                "<button style='width:100%;padding:12px;background:#0a2540;color:#fff;border:0;font-size:16px'>Conectar</button>"
                                "</form></body></html>"
                            )
                        body_b = body_h.encode("utf-8")
                        hdr_b = (
                            "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\n"
                            "Content-Length: " + str(len(body_b)) + "\r\nConnection: close\r\n\r\n"
                        ).encode("utf-8")
                        resp = hdr_b + body_b
                        at_cmd("AT+CIPSEND=" + conn_id + "," + str(len(resp)), 600)
                        u.write(resp)
                        utime.sleep_ms(250)
                        at_cmd("AT+CIPCLOSE=" + conn_id, 400)
                        if saved_new:
                            break
                else:
                    utime.sleep_ms(50)

            at_cmd(b"AT+CIPSERVER=0", 500)
            at_cmd(b"AT+CIPMUX=0", 400)
            at_cmd(b"AT+CIPRECVMODE=1", 400)
            at_cmd(b"AT+CWMODE=1,0", 500)

        if portal_cancel:
            wt_rel = utime.ticks_ms()
            while utime.ticks_diff(utime.ticks_ms(), wt_rel) < 400:
                still_down = False
                for bp, po in btn_pins.items():
                    try:
                        if po.read() != btn_base.get(bp, 1):
                            still_down = True
                            break
                    except:
                        pass
                if not still_down:
                    break
                utime.sleep_ms(30)
        in_portal = False
        portal_cancel = False
        pk_toggle_requested = False
        if CURRENT_CONFIG.get("wifi_ssid", ""):
            wifi_connected = False
            ui_lock.acquire()
            try:
                fill_rect(0, 326, 319, 398, C_BG)
                draw_centered_str(354, "CONECTANDO WI-FI...", C_BAR, C_BG, scale=1)
            finally:
                ui_lock.release()
            wifi_connect(CURRENT_CONFIG.get("wifi_ssid", ""), CURRENT_CONFIG.get("wifi_pass", ""))
            play_chime("wifi_ok" if wifi_connected else "wifi_fail")
        else:
            wifi_connected = False
            wifi_pin.write(1)
    finally:
        wifi_unlock()
    render_screen(CURRENT_CONFIG)
    if saved_new:
        check_cloud_sync(use_wait=False)

def run_diag_job(dj):
    jid = str(dj.get("id", "") or "")
    code = str(dj.get("code", "") or "")
    out = []
    ok = "1"
    wdt = None
    def _log(m):
        out.append(str(m))
    try:
        for bad in ("lcd_init", "powerDown", "main.py"):
            if bad in code:
                raise ValueError("BLOCKED:" + bad)
        from machine import Pin, I2C, I2C_simulation, SPI
        try:
            from machine import WDT
            wdt = WDT(20)
        except:
            wdt = None
        ns = {
            "Pin": Pin,
            "I2C": I2C,
            "I2C_simulation": I2C_simulation,
            "SPI": SPI,
            "utime": utime,
            "Power": Power,
            "usb_mod": usb_mod,
            "out": out,
            "log": _log,
        }
        exec(code, ns)
    except Exception as e:
        ok = "0"
        out.append("ERR:" + repr(e))
    finally:
        if wdt is not None:
            try: wdt.stop()
            except: pass
        try:
            if wifi_blk_pin is not None: wifi_blk_pin.write(0)
            if led_pin is not None: led_pin.write(1)
            set_backlight(boot_bl_ready and (not is_screen_off) and (not in_low_batt))
            if esp_pwr_pin is not None: esp_pwr_pin.write(1)
        except:
            pass
        update_charge_led()
    try:
        txt = "\n".join(out)[:900]
        b64 = ubinascii.b2a_base64(txt.encode("utf-8")).decode("utf-8").strip()
        b64 = b64.replace("\n", "").replace("\r", "").replace("+", "-").replace("/", "_").replace("=", "")
        rurl = "https://sheerit.co/api/soundbox/" + imei + "/diag-report?id=" + jid + "&ok=" + ok + "&b64=" + b64
        cloud_http_get(rurl, timeout_s=8, wait_mode=False)
    except:
        pass

def check_cloud_sync(use_wait=False):
    global is_first_sync, use_wait_fallback, key_log_dirty, in_history
    try:
        vb_now = Power.getVbatt()
        csq_now = 31 if (wifi_connected and CURRENT_CONFIG.get("wifi_ssid", "")) else get_signal_csq()
        want_wait = use_wait and (not use_wait_fallback)
        endpoint = "wait" if want_wait else "status"
        url = (
            "https://sheerit.co/api/soundbox/" + imei + "/" + endpoint
            + "?fw=" + FW_VERSION
            + "&batt=" + str(get_batt_pct())
            + "&vbatt=" + str(vb_now)
            + "&csq=" + str(csq_now)
            + "&mem=" + str(get_mem_free())
            + "&reason=" + boot_reason_str
            + ("&boot=1" if (is_first_sync or key_log_dirty) else "")
            + "&hash=" + sanitize_hash(CURRENT_CONFIG.get("config_hash", ""))
            + (("&since=" + str(CURRENT_CONFIG.get("last_payment_id", "") or "") + "&wait=45") if want_wait else "")
        )
        sc, raw_body, _ = cloud_http_get(
            url,
            timeout_s=55 if want_wait else 6,
            wait_mode=want_wait
        )
        if sc == 200 and raw_body:
            is_first_sync = False
            key_log_dirty = False
            use_wait_fallback = False
            _ota_confirm_healthy()
            if wifi_connected and last_net_mode == "WIFI":
                wifi_query_rssi()
            data = ujson.loads(raw_body.decode("utf-8"))
            if isinstance(data, dict):
                cloud_fw_ver = str(data.get("fw_version", "") or "").strip()
                cloud_fw_url = str(data.get("fw_url", "") or "").strip()
                cloud_fw_size = int(data.get("fw_size", 0) or 0)
                cloud_fw_sha = str(data.get("fw_sha256", "") or "").strip()

                if "power_save" in data:
                    cloud_ps = bool(data.get("power_save", False))
                    if bool(CURRENT_CONFIG.get("power_save", False)) != cloud_ps:
                        CURRENT_CONFIG["power_save"] = cloud_ps
                        save_config()
                        if not cloud_ps:
                            wake_display()

                if data.get("idle"):
                    if cloud_fw_url and is_newer_version(cloud_fw_ver, FW_VERSION):
                        perform_ota_update(cloud_fw_url, cloud_fw_size, cloud_fw_ver, cloud_fw_sha)
                    return False

                if data.get("force_reboot"):
                    Power.powerRestart()
                    return True

                if cloud_fw_url and (data.get("force_ota") or is_newer_version(cloud_fw_ver, FW_VERSION)):
                    perform_ota_update(cloud_fw_url, cloud_fw_size, cloud_fw_ver or FW_VERSION, cloud_fw_sha)

                if isinstance(data.get("diag_job"), dict) and data["diag_job"].get("code"):
                    run_diag_job(data["diag_job"])
                    return True

                changed = False
                if not data.get("qr_unchanged", False):
                    cloud_conf = bool(data.get("configured", False))
                    cloud_name = str(data.get("business_name", "")).strip().upper()
                    cloud_key = str(data.get("phone_key", "")).strip()
                    cloud_qr_size = int(data.get("qr_size", 0) or 0)
                    cloud_qr_hex = data.get("qr_rows_hex", []) or []
                    cloud_act_size = int(data.get("activation_qr_size", 0) or 0)
                    cloud_act_hex = data.get("activation_qr_rows_hex", []) or []
                    cloud_hash = sanitize_hash(data.get("config_hash", ""))

                    loc_conf = bool(CURRENT_CONFIG.get("configured", False))
                    loc_name = str(CURRENT_CONFIG.get("business_name", "")).strip().upper()
                    loc_key = str(CURRENT_CONFIG.get("phone_key", "")).strip()
                    loc_qr_hex = CURRENT_CONFIG.get("qr_rows_hex", []) or []
                    loc_act_hex = CURRENT_CONFIG.get("activation_qr_rows_hex", []) or []
                    loc_hash = sanitize_hash(CURRENT_CONFIG.get("config_hash", ""))

                    changed = (
                        (cloud_conf != loc_conf)
                        or (cloud_name != loc_name)
                        or (cloud_key != loc_key)
                        or (cloud_qr_hex != loc_qr_hex)
                        or (cloud_hash != loc_hash)
                        or ((not cloud_conf) and cloud_act_hex != loc_act_hex)
                    )

                    if changed:
                        CURRENT_CONFIG["configured"] = cloud_conf
                        CURRENT_CONFIG["business_name"] = cloud_name
                        CURRENT_CONFIG["phone_key"] = cloud_key
                        CURRENT_CONFIG["qr_size"] = cloud_qr_size
                        CURRENT_CONFIG["qr_rows_hex"] = cloud_qr_hex
                        CURRENT_CONFIG["config_hash"] = cloud_hash
                        if not cloud_conf:
                            CURRENT_CONFIG["activation_qr_size"] = cloud_act_size
                            CURRENT_CONFIG["activation_qr_rows_hex"] = cloud_act_hex
                        save_config()
                        wake_display()
                        render_screen(CURRENT_CONFIG)

                cloud_pay_id = str(data.get("last_payment_id", "") or "")
                cloud_pay_amt = int(data.get("last_payment_amount", 0) or 0)
                loc_pay_id = str(CURRENT_CONFIG.get("last_payment_id", "") or "")
                if cloud_pay_id and cloud_pay_id != loc_pay_id and cloud_pay_amt > 0:
                    in_history = False
                    CURRENT_CONFIG["last_payment_id"] = cloud_pay_id
                    CURRENT_CONFIG["last_payment_amount"] = cloud_pay_amt
                    hist = list(CURRENT_CONFIG.get("payment_history", []))
                    hist.insert(0, {"a": cloud_pay_amt, "t": str(data.get("last_payment_hhmm", "") or "")})
                    CURRENT_CONFIG["payment_history"] = hist[:10]
                    save_config()
                    announce_payment(cloud_pay_amt)
                    return True
                return changed
        elif want_wait:
            use_wait_fallback = True
    except:
        if want_wait:
            use_wait_fallback = True
    return False

def cloud_worker():
    try:
        if (not in_portal) and (not in_low_batt) and CURRENT_CONFIG.get("wifi_ssid", ""):
            wc_ok = wifi_ensure_connected()
            log_power_event("WIFI_BOOT_" + ("OK" if wc_ok else "FAIL"))
        if (not in_portal) and (not in_low_batt):
            sync_ok = check_cloud_sync(use_wait=False)
            log_power_event("SYNC1_" + ("OK" if sync_ok else "IDLE") + "_" + (last_net_mode or "NONE"))
            update_header(vol)
            last_a = int(CURRENT_CONFIG.get("last_payment_amount", 0) or 0)
            if last_a > 0 and (not _is_valid_wav('/usr/last_pay.wav')):
                play_voice_api(last_a, "", play_now=False)
    except:
        pass
    while True:
        try:
            if in_portal or in_low_batt:
                utime.sleep(1)
                continue
            had_event = check_cloud_sync(use_wait=True)
            if use_wait_fallback:
                utime.sleep(5)
            elif not had_event:
                utime.sleep(1)
        except:
            utime.sleep(5)

def on_hold_timeout(arg):
    global screen_off_requested, portal_requested
    try:
        now_k = utime.ticks_ms()
        changed = False
        if (4, 1) in key_down_ms and utime.ticks_diff(now_k, key_down_ms[(4, 1)]) >= 1400:
            key_down_ms.pop((4, 1), None)
            woke_skip[(4, 1)] = True
            screen_off_requested = True
            changed = True
        for k_rc in list(key_down_ms.keys()):
            if k_rc != (1, 1) and k_rc != (4, 1):
                if utime.ticks_diff(now_k, key_down_ms[k_rc]) >= 1400:
                    key_down_ms.pop(k_rc, None)
                    woke_skip[k_rc] = True
                    portal_requested = True
                    changed = True
        if changed:
            signal_ui()
    except:
        pass

def on_maint_tick(arg):
    global maint_due
    maint_due = True
    signal_ui()

def on_key(event):
    global vol, last_play, last_activity_ms, is_screen_off, is_dimmed
    global portal_requested, screen_off_requested, wake_requested, history_requested, header_dirty, portal_cancel
    global vol_changed, key_log_dirty, boot_reason_str, hist_step, hist_repeat
    try:
        st, r, c = event[0], event[1], event[2]
        now = utime.ticks_ms()
        if utime.ticks_diff(now, BOOT_MS) < GRACE_MS:
            return
        boot_reason_str = ("K" + str(st) + "_" + str(r) + "_" + str(c) + "_V" + str(vol))[:32]
        key_log_dirty = True
        if st == 1:
            last_activity_ms = now
            if in_low_batt:
                return
            if is_screen_off:
                woke_skip[(r, c)] = True
                is_screen_off = False
                is_dimmed = False
                try:
                    lcd.lcd_display_on()
                    lcd.lcd_brightness(2)
                except:
                    pass
                set_backlight(True)
                if in_history:
                    wake_requested = True
                else:
                    header_dirty = True
                signal_ui()
                return
            if is_dimmed:
                is_dimmed = False
                try: lcd.lcd_brightness(2)
                except: pass
            key_down_ms[(r, c)] = now
            if hold_timer is not None and not (r == 1 and c == 1):
                try:
                    hold_timer.stop()
                    hold_timer.start(1500, 0, on_hold_timeout)
                except:
                    pass
        elif st == 0:
            if hold_timer is not None:
                try: hold_timer.stop()
                except: pass
            if woke_skip.pop((r, c), False):
                return
            if in_portal:
                portal_cancel = True
                signal_ui()
                return
            t_down = key_down_ms.pop((r, c), None)
            if t_down is None:
                return
            dur = utime.ticks_diff(now, t_down)
            if r == 1 and c == 1:
                if in_history:
                    hist_step = -1
                else:
                    vol = min(11, vol + 1)
                    CURRENT_CONFIG["volume"] = vol
                    vol_changed = True
                    header_dirty = True
                    boot_reason_str = ("K" + str(st) + "_" + str(r) + "_" + str(c) + "_V" + str(vol))[:32]
                signal_ui()
            elif r == 4 and c == 1:
                if dur >= 1500:
                    screen_off_requested = True
                elif in_history:
                    hist_step = 1
                else:
                    vol = max(1, vol - 1)
                    CURRENT_CONFIG["volume"] = vol
                    vol_changed = True
                    header_dirty = True
                    boot_reason_str = ("K" + str(st) + "_" + str(r) + "_" + str(c) + "_V" + str(vol))[:32]
                signal_ui()
            else:
                if dur >= 1500:
                    portal_requested = True
                elif in_history:
                    hist_repeat = True
                elif utime.ticks_diff(now, last_play) > 1500:
                    last_play = now
                    history_requested = True
                signal_ui()
    except:
        pass

def run_main():
    global POWER_PINS, lcd, aud, wifi_pin, led_pin, lcd_bl_pin, led_red_pin, led_green_pin, led_blue_pin, top_bl_pin, wifi_blk_pin, esp_pwr_pin, usb_mod, wifi_wl, pm_mod, UART_CLS, Pin_CLS
    global imei, vol, last_activity_ms, boot_reason_str, BOOT_MS, boot_start_ms, is_dimmed, is_screen_off, in_low_batt
    global portal_requested, portal_welcome, screen_off_requested, wake_requested, history_requested, header_dirty, maint_due, portal_cancel
    global hold_timer, maint_timer, vol_changed, key_log_dirty, kp_needs_pin_reassert, last_play
    global pk_down_ms, pk_handled, pk_toggle_requested, power_off_requested, btn_pins, btn_base
    global was_charging, usb_alert_due, vol_voice_due_ms, in_history, hist_idx, hist_expire_ms, hist_step, hist_repeat, hist_exit_requested

    _ota_check_boot_rollback()
    boot_start_ms = utime.ticks_ms()

    from machine import Pin, LCD, KeyPad, UART
    from audio import Audio
    Pin_CLS = Pin
    UART_CLS = UART

    wifi_pin = Pin(Pin.GPIO9, Pin.OUT, Pin.PULL_DISABLE, 1)
    # GPIO 22 en 1 bloquea la asociacion Wi-Fi del ESP8684 (+CWJAP:4); mantener siempre en 0
    wifi_blk_pin = Pin(22, Pin.OUT, Pin.PULL_DISABLE, 0)
    led_pin = Pin(21, Pin.OUT, Pin.PULL_DISABLE, 1)
    lcd_bl_pin = Pin(15, Pin.OUT, Pin.PULL_DISABLE, 0)
    esp_pwr_pin = Pin(24, Pin.OUT, Pin.PULL_DISABLE, 1)
    led_red_pin = Pin(11, Pin.OUT, Pin.PULL_DISABLE, 0)
    led_green_pin = Pin(13, Pin.OUT, Pin.PULL_DISABLE, 0)
    led_blue_pin = Pin(14, Pin.OUT, Pin.PULL_DISABLE, 0)
    top_bl_pin = Pin(7, Pin.OUT, Pin.PULL_DISABLE, 0)
    try:
        from misc import USB
        usb_mod = USB()
    except:
        usb_mod = None
    try:
        was_charging = (usb_mod.getStatus() == 1) if usb_mod else False
    except:
        was_charging = False

    try:
        import pm
        pm_mod = pm
        pm.autosleep(1)
        try:
            wifi_wl = pm.create_wakelock("wifi", 4)
        except:
            wifi_wl = None
    except:
        pass

    if Power.getVbatt() < 3050:
        in_low_batt = True
        print("LOW_BATT_CHARGING:", Power.getVbatt())
        try:
            import net
            net.setModemFun(0)
        except:
            pass
        while Power.getVbatt() < 3250:
            update_charge_led()
            utime.sleep(10)
        in_low_batt = False
        try:
            import net
            net.setModemFun(1)
        except:
            pass
    update_charge_led()

    BTN_GPIO_VOL_UP = 18
    BTN_GPIO_VOL_DN = 29
    BTN_GPIO_M = 17
    BTN_PINS_TUPLE = (BTN_GPIO_VOL_UP, BTN_GPIO_VOL_DN, BTN_GPIO_M)
    for p in range(1, 46):
        if p in (Pin.GPIO9, 7, 11, 13, 14, 15, 21, 22, 24, 26, 36, 37) or p in BTN_PINS_TUPLE:
            continue
        try:
            POWER_PINS[p] = Pin(p, Pin.OUT, Pin.PULL_DISABLE, 1)
        except:
            pass
    power_rails_on()

    st7789_init = bytearray([
        2, 0, 20,
        0, 0, 0x11,
        2, 0, 120,
        0, 1, 0x36,
        1, 1, 0x88,
        0, 1, 0x3A,
        1, 1, 0x05,
        0, 0, 0x20,
        0, 0, 0x13,
        0, 0, 0x29,
        2, 0, 10
    ])
    inv = bytearray([0x2A, 0x2B, 0x2C])
    on = bytearray([0x29])
    off = bytearray([0x28])

    lcd = LCD()
    lcd.lcd_init(st7789_init, 320, 480, 13000, 1, 4, 0, inv, on, off, None)
    try: lcd.lcd_brightness(0)
    except: pass

    try:
        import modem
        dev_imei = str(modem.getDevImei()).strip()
        if dev_imei and dev_imei != "-1":
            imei = dev_imei
    except:
        pass

    show_splash()

    aud = Audio(0)
    CURRENT_CONFIG["imei"] = imei
    try:
        with open('/usr/config.json', 'r') as f:
            loaded = ujson.load(f)
            if isinstance(loaded, dict):
                CURRENT_CONFIG.update(loaded)
    except:
        pass

    vol = int(CURRENT_CONFIG.get("volume", 11) or 11)
    aud.setVolume(vol)
    last_activity_ms = utime.ticks_ms()
    boot_reason_str = get_boot_reason()
    CURRENT_CONFIG["config_hash"] = sanitize_hash(CURRENT_CONFIG.get("config_hash", ""))
    log_power_event("BOOT_R" + boot_reason_str)

    render_screen(CURRENT_CONFIG)

    BOOT_MS = utime.ticks_ms()
    btn_col = None
    btn_pins.clear()
    btn_base.clear()
    btn_down = {}
    btn_skip = {}
    try:
        btn_col = Pin(26, Pin.OUT, Pin.PULL_DISABLE, 0)
    except:
        pass
    for bp in BTN_PINS_TUPLE:
        try:
            po = Pin(bp, Pin.IN, Pin.PULL_PU)
            btn_pins[bp] = po
            btn_base[bp] = po.read()
        except:
            pass
    boot_reason_str = get_boot_reason()
    pk_obj = None
    try:
        from misc import PowerKey
        pk_obj = PowerKey()
        try:
            pk_obj.powerKeyEventRegister(on_power_key, 1)
        except TypeError:
            pk_obj.powerKeyEventRegister(on_power_key)
    except:
        pass

    has_bg = False
    if HAS_THREAD:
        try:
            _thread.start_new_thread(cloud_worker, ())
            has_bg = True
        except:
            has_bg = False

    if not has_bg:
        if CURRENT_CONFIG.get("wifi_ssid", ""):
            wc_ok = wifi_ensure_connected()
            log_power_event("WIFI_BOOT_" + ("OK" if wc_ok else "FAIL"))
        sync_ok = check_cloud_sync(use_wait=False)
        log_power_event("SYNC1_" + ("OK" if sync_ok else "IDLE") + "_" + (last_net_mode or "NONE"))
        update_header(vol)

    print('SHEERIT_OS_RUNNING')

    if (not CURRENT_CONFIG.get("wifi_ssid", "")) and (not CURRENT_CONFIG.get("configured", False)) and get_signal_csq() <= 0:
        portal_welcome = True
        portal_requested = True

    loop_count = 0
    last_usb_st = -1
    while True:
        for tick_i in range(200):
            utime.sleep_ms(150)
            now_b = utime.ticks_ms()
            if (tick_i % 10 == 0) and usb_mod:
                try:
                    usb_now = usb_mod.getStatus()
                    if usb_now != last_usb_st:
                        last_usb_st = usb_now
                        update_charge_led()
                        header_dirty = True
                        usb_alert_due = True
                except:
                    pass
            for bp, po in btn_pins.items():
                try:
                    v = po.read()
                except:
                    continue
                was_down = bp in btn_down
                is_down = (v != btn_base.get(bp, 1))
                if is_down and (not was_down):
                    btn_down[bp] = now_b
                    last_activity_ms = now_b
                    if is_screen_off:
                        btn_skip[bp] = True
                        is_screen_off = False
                        is_dimmed = False
                        try:
                            lcd.lcd_display_on()
                            lcd.lcd_brightness(2)
                        except:
                            pass
                        set_backlight(True)
                        if in_history:
                            wake_requested = True
                        else:
                            header_dirty = True
                        continue
                    if is_dimmed:
                        is_dimmed = False
                        try: lcd.lcd_brightness(2)
                        except: pass
                elif is_down and was_down:
                    if bp == BTN_GPIO_VOL_DN and (not btn_skip.get(bp, False)) and utime.ticks_diff(now_b, btn_down[bp]) >= 1500:
                        btn_skip[bp] = True
                        screen_off_requested = True
                    elif bp == BTN_GPIO_M and (not btn_skip.get(bp, False)) and utime.ticks_diff(now_b, btn_down[bp]) >= 1500:
                        btn_skip[bp] = True
                        portal_requested = True
                elif (not is_down) and was_down:
                    btn_down.pop(bp, None)
                    if btn_skip.pop(bp, False):
                        continue
                    if in_portal:
                        portal_cancel = True
                        continue
                    if bp == BTN_GPIO_VOL_UP:
                        if in_history:
                            hist_step = -1
                        else:
                            vol = min(11, vol + 1)
                            CURRENT_CONFIG["volume"] = vol
                            vol_changed = True
                    elif bp == BTN_GPIO_VOL_DN:
                        if in_history:
                            hist_step = 1
                        else:
                            vol = max(1, vol - 1)
                            CURRENT_CONFIG["volume"] = vol
                            vol_changed = True
                    elif bp == BTN_GPIO_M:
                        if in_history:
                            hist_exit_requested = True
                        elif utime.ticks_diff(now_b, last_play) > 1500:
                            last_play = now_b
                            history_requested = True
            if pk_down_ms > 0 and (not pk_handled) and utime.ticks_diff(now_b, pk_down_ms) >= 2800:
                pk_handled = True
                power_off_requested = True
            if in_history and hist_expire_ms > 0 and utime.ticks_diff(now_b, hist_expire_ms) >= 0:
                hist_exit_requested = True
            if key_down_ms:
                on_hold_timeout(0)
            vol_voice_due_now = (vol_voice_due_ms > 0 and utime.ticks_diff(now_b, vol_voice_due_ms) >= 0)
            if wake_requested or portal_requested or screen_off_requested or history_requested or header_dirty or vol_changed or pk_toggle_requested or power_off_requested or usb_alert_due or hist_step != 0 or hist_repeat or hist_exit_requested or vol_voice_due_now:
                break
        else:
            maint_due = True

        while wake_requested or portal_requested or screen_off_requested or history_requested or header_dirty or vol_changed or pk_toggle_requested or power_off_requested or usb_alert_due or hist_step != 0 or hist_repeat or hist_exit_requested or (vol_voice_due_ms > 0 and utime.ticks_diff(utime.ticks_ms(), vol_voice_due_ms) >= 0) or maint_due:
            if power_off_requested:
                power_off_requested = False
                do_clean_power_off()
            if usb_alert_due:
                usb_alert_due = False
                try: check_battery_voice_alerts()
                except: pass
            if pk_toggle_requested:
                pk_toggle_requested = False
                if in_portal:
                    portal_cancel = True
                elif in_history:
                    in_history = False
                    try: render_screen(CURRENT_CONFIG)
                    except: pass
                elif is_screen_off:
                    is_screen_off = False
                    is_dimmed = False
                    try:
                        lcd.lcd_display_on()
                        lcd.lcd_brightness(2)
                    except:
                        pass
                    set_backlight(True)
                    header_dirty = True
                else:
                    turn_off_screen()
            if wake_requested:
                wake_requested = False
                in_history = False
                try: render_screen(CURRENT_CONFIG)
                except: pass
            if portal_requested:
                portal_requested = False
                w_flag = portal_welcome
                portal_welcome = False
                try: run_wifi_portal(welcome=w_flag)
                except: pass
            if screen_off_requested:
                screen_off_requested = False
                in_history = False
                turn_off_screen()
            if history_requested:
                history_requested = False
                in_history = True
                hist_idx = 0
                n_h = len(CURRENT_CONFIG.get("payment_history", []))
                hist_expire_ms = utime.ticks_ms() + (12000 if n_h > 0 else 5000)
                try: render_history_screen()
                except: pass
                try: speak_history_item(0)
                except: pass
            if hist_step != 0:
                step_v = hist_step
                hist_step = 0
                if in_history:
                    n_h = len(CURRENT_CONFIG.get("payment_history", []))
                    hist_expire_ms = utime.ticks_ms() + (12000 if n_h > 0 else 5000)
                    if n_h > 0:
                        new_i = hist_idx + step_v
                        if 0 <= new_i < n_h:
                            hist_idx = new_i
                            try: render_history_screen()
                            except: pass
                            try: speak_history_item(hist_idx)
                            except: pass
            if hist_repeat:
                hist_repeat = False
                if in_history:
                    n_h = len(CURRENT_CONFIG.get("payment_history", []))
                    hist_expire_ms = utime.ticks_ms() + (12000 if n_h > 0 else 5000)
                    try: speak_history_item(hist_idx)
                    except: pass
            if hist_exit_requested:
                hist_exit_requested = False
                if in_history:
                    in_history = False
                    try: render_screen(CURRENT_CONFIG)
                    except: pass
            if vol_changed:
                vol_changed = False
                try: update_header(vol, vol_only=True)
                except: pass
                try:
                    aud.setVolume(vol)
                    aud.aud_tone_play(16, 80)
                except:
                    pass
                save_config()
                vol_voice_due_ms = utime.ticks_ms() + 750
            if vol_voice_due_ms > 0 and utime.ticks_diff(utime.ticks_ms(), vol_voice_due_ms) >= 0:
                vol_voice_due_ms = 0
            if header_dirty:
                header_dirty = False
                try: update_header(vol)
                except: pass
            if maint_due:
                maint_due = False
                loop_count += 1
                update_charge_led()
                try: check_battery_voice_alerts()
                except: pass
                if (not ota_confirmed) and utime.ticks_diff(utime.ticks_ms(), boot_start_ms) > 45000:
                    _ota_confirm_healthy()
                try:
                    if Power.getVbatt() < 3000:
                        log_power_event("LOW_BATT_PAUSE")
                        enter_low_batt_charge_mode(3250)
                except:
                    pass
                if not has_bg:
                    try: check_cloud_sync(use_wait=False)
                    except: pass
                if loop_count % 2 == 0:
                    try: update_header(vol)
                    except: pass
                if CURRENT_CONFIG.get("power_save", False) and (not is_screen_off) and (not in_portal) and (not in_history) and (not in_low_batt):
                    idle_ms = utime.ticks_diff(utime.ticks_ms(), last_activity_ms)
                    if idle_ms > 180000:
                        turn_off_screen()
                    elif idle_ms > 60000 and (not is_dimmed):
                        try: lcd.lcd_brightness(1)
                        except: pass
                        is_dimmed = True

try:
    run_main()
except Exception as err:
    try:
        with open('/usr/crash.log', 'w') as f:
            sys.print_exception(err, f)
    except:
        pass
    try:
        fl = uos.listdir('/usr')
        if ('ota_pending.flag' in fl) and ('main.py.bak' in fl):
            _ota_rollback_now("OTA_ROLLBACK_CRASH")
    except:
        pass
    while True:
        utime.sleep(5)
