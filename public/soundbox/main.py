# -*- coding: utf-8 -*-
"""
SheerIT Autonomous Terminal Firmware - Production Engine v2.0
Display: 320x480 Full Display edge-to-edge
Orientation: Upright (MADCTL = 0x80, MY=1, MX=0 - Sin espejo)
Logo: SheerIT Cyan & Black Logo Startup Animation
Sync: 4G / LTE Cloud Sync con sheerit.co
"""
import sys

FW_VERSION = "2.4.0"

try:
    import gc
    import uos
    import utime
    import ujson
    import ubinascii
    from misc import Power
    # Proteccion de carga: si la bateria esta baja (< 3050 mV), esperar en reposo sin encender pantalla, pines ni 4G
    if Power.getVbatt() < 3050:
        print("LOW_BATT_CHARGING:", Power.getVbatt())
        while Power.getVbatt() < 3150:
            utime.sleep(5)
    Power.camVDD2V8Enable(1)
    from machine import Pin, LCD, KeyPad
    from audio import Audio

    # 1. Pines de alimentacion y backlight (seguros)
    global POWER_PINS
    POWER_PINS = []
    for p in range(1, 46):
        try:
            POWER_PINS.append(Pin(p, Pin.OUT, Pin.PULL_DISABLE, 1))
        except:
            pass

    # 2. Inicializacion Nativa 320x480
    st7789_init = bytearray([
        2, 0, 120,
        0, 0, 0x11,
        2, 0, 120,
        0, 1, 0x36,
        1, 1, 0x80,       # MADCTL = 0x80 (MY=1, MX=0: DERECHO Y SIN ESPEJO)
        0, 1, 0x3A,
        1, 1, 0x05,       # 16-bit RGB565
        0, 0, 0x20,       # Color Inversion OFF
        0, 0, 0x13,       # Normal Display Mode
        0, 0, 0x29,       # Display ON
        2, 0, 50
    ])

    inv = bytearray([0x2A, 0x2B, 0x2C])
    on = bytearray([0x29])
    off = bytearray([0x28])

    lcd = LCD()
    lcd.lcd_init(st7789_init, 320, 480, 13000, 1, 4, 0, inv, on, off, None)
    lcd.lcd_brightness(2)

    # 3. Colores Oficiales SheerIT
    C_BG   = 0xFFFF # Blanco puro
    C_INK  = 0x0000 # Negro solido
    C_BAR  = 0x0928 # Azul Marino SheerIT (#0a2540)
    C_CYAN = 0x06DB # Cyan Oficial SheerIT (#00d2d3)
    C_RED  = 0xF800 # Rojo acento
    C_GRY  = 0x8410 # Gris medio

    def fill_rect(x1, y1, x2, y2, color):
        w = x2 - x1 + 1
        hi, lo = (color >> 8) & 0xFF, color & 0xFF
        line = bytearray([hi, lo] * w)
        for y in range(y1, y2 + 1):
            try: lcd.lcd_write(line, x1, y, x2, y)
            except: pass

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
    }

    def draw_str(x, y, text, fg, bg, scale=1):
        cx = x
        hi_f, lo_f = (fg >> 8) & 0xFF, fg & 0xFF
        hi_b, lo_b = (bg >> 8) & 0xFF, bg & 0xFF
        on_mod = bytearray([hi_f, lo_f] * scale)
        off_mod = bytearray([hi_b, lo_b] * scale)
        for ch in text.upper():
            bitmap = FONT.get(ch, [0]*12)
            cy = y
            for row in bitmap:
                line = bytearray()
                for b in range(7, -1, -1):
                    line.extend(on_mod if (row >> b) & 1 else off_mod)
                for _ in range(scale):
                    try: lcd.lcd_write(line, cx, cy, cx + (8 * scale) - 1, cy)
                    except: pass
                    cy += 1
            cx += 8 * scale

    def draw_centered_str(y, text, fg, bg, scale=1):
        w = len(text) * 8 * scale
        x = max(4, (320 - w) // 2)
        draw_str(x, y, text, fg, bg, scale)

    # 4. TRANSICION DE INICIO CON LOGO SHEERIT OFICIAL
    LOGO_RLE = "dgAFAUcAAgEKAgMBPgACARACAgE6AAIBFQIBATcAAQEYAgEBNQABAQ0CAwEKAgEBMwABAQwCBgEKAgEBMQABAQwCCAEKAjAAAQEMAgoBAwIEAQICAQEvAAEBDAIEAQEABQEBAgIBAwICAQICLgABAQwCAwEFAAUBAQIDAAECAgEBAi4AAQEMAgIBBwADAQECBQABAgIBLQACAQwCAgEHAAMBAQIGAAIBLQABAQ0CAgEHAAMBAQIGAAIBLAACAQ0CAgEHAAMBAQIFAAECAgEsAAIBDQICAQcABAEBAgQAAQICASwAAgEOAgEBBwAFAQMCAwEtAAIBDgIBAQcACwEsAAMBDgIBAQgACQEtAAMBDwIBAQgACAEtAAMBDwICAQgABQEvAAMBEAIBATwABAEQAgEBPAADARECAQE7AAMBEQIBATsABAEMAgYBOwADAQoCCQE6AAQBBwIFAQMCBAE6AAQBBQIEAQECBQABAgMBOQAEAQYCAgEBAgcAAQIDATkABAEEAgIBAQIJAAQBOAAFAQMCAgEBAgkAAQICAQECAQE4AAUBAgICAQoAAQICAQICAQE4AAgBCgABAgIBAwIBATcACAEBAgkAAQICAQQCAQE3AAcBAQIJAAIBBgIBATcABwEBAgcAAQICAQYCAgE3AAcBAgIDAAICAgEIAgEBOAAJAQECBAEKAgEBOAANAQsCAQE4AAoBDgIBATgABQESAgEBOQAFARICAQE5AAUBEQIBAToABAESAgEBOQAFARECAQE6AAUBEQIBAToABAERAgEBOwAEARECOwAFARACAQE7AAQBEAIBATsABQEPAgEBPAAEAQ8CAQEqAAMBDwAEAQ8CAQEoAAcBDQAFAQ4CAQEnAAQBAQIEAQwABQEOAgEBJwACAQECAwABAgIBDQAEAQ4CAQEmAAIBAQIFAAECAgEMAAQBDgInAAEBAQIHAAECAQEMAAQBDgInAAEBAQIHAAECAQEMAAQBDQIBASYAAgEBAgcAAQICAQsABAENAgEBJgACAQECBwABAgIBCgAEAQ0CAQEnAAMBAQIFAAECAQEBAgIBCQAEAQ0CAQEnAAQBAgIBAAICAQECAgIBCAAFAQwCAQEoAAMBAQIGAQMCAgEGAAUBDQIBASkAAgEKAg0BDAICASkAAwEKAgsBDAICASoABAEKAggBDQICASwABAEdAgMBLQAEARoCBAEuAAUBFwIFATAABwESAgUBMwAJAQsCCAE2ABgBOQAVAT0AEAFEAAkBxwA="

    def draw_sheerit_logo(start_x, start_y):
        try:
            raw = ubinascii.a2b_base64(LOGO_RLE)
            color_map = {
                0: C_BG,
                1: C_INK,
                2: C_CYAN
            }
            # Decodificar e imprimir linea por linea (80 lineas de 80 px)
            cur_x = start_x
            cur_y = start_y
            end_x = start_x + 80
            buf = bytearray()
            for i in range(0, len(raw), 2):
                count = raw[i]
                c_val = color_map.get(raw[i+1], C_BG)
                hi, lo = (c_val >> 8) & 0xFF, c_val & 0xFF
                pix = bytearray([hi, lo])
                for _ in range(count):
                    buf.extend(pix)
                    cur_x += 1
                    if cur_x == end_x:
                        try: lcd.lcd_write(buf, start_x, cur_y, end_x - 1, cur_y)
                        except: pass
                        buf = bytearray()
                        cur_x = start_x
                        cur_y += 1
        except Exception as e:
            pass

    def show_splash():
        # Limpieza a blanco
        fill_rect(0, 0, 319, 479, C_BG)
        # Barra superior e inferior decorativa
        fill_rect(0, 0, 319, 6, C_CYAN)
        fill_rect(0, 474, 319, 479, C_CYAN)
        # Dibujar Logo SheerIT centrado (80x80 px en X=120, Y=140)
        draw_sheerit_logo(120, 140)
        draw_centered_str(240, "SHEERIT", C_BAR, C_BG, scale=3)
        draw_centered_str(285, "SHEERIT.CO", C_CYAN, C_BG, scale=1)
        draw_centered_str(315, "INICIANDO SISTEMA...", C_GRY, C_BG, scale=1)
        utime.sleep_ms(1500)

    # 5. Obtener Hardware IMEI
    imei = "869947082415144"
    try:
        import modem
        dev_imei = str(modem.getDevImei()).strip()
        if dev_imei and dev_imei != "-1":
            imei = dev_imei
    except:
        pass

    # Mostrar Splash al encender
    show_splash()

    # 6. Audio y Teclado
    aud = Audio(0)
    vol = 11
    aud.setVolume(vol)

    def get_batt_pct():
        try:
            v = Power.getVbatt()
            if v >= 4150: return 100
            if v <= 3400: return 10
            return min(100, max(5, int((v - 3400) * 90 / (4150 - 3400) + 10)))
        except:
            return 75

    def get_signal_csq():
        try:
            import net
            v = net.csqQueryPoll()
            if isinstance(v, int) and 0 <= v <= 31:
                return v
        except:
            pass
        return -1

    def update_header(vol_val):
        fill_rect(0, 0, 319, 34, C_BAR)
        csq = get_signal_csq()
        if 1 <= csq <= 31:
            draw_str(10, 10, "4G " + str(csq), C_BG, C_BAR, scale=1)
        else:
            draw_str(10, 10, "SIN SIM", C_RED, C_BAR, scale=1)
        draw_str(85, 10, "VOL " + str(vol_val), C_BG, C_BAR, scale=1)
        draw_str(160, 10, "SHEERIT", C_CYAN, C_BAR, scale=1)
        pct_text = str(get_batt_pct()) + "%"
        draw_str(260, 10, pct_text, C_BG, C_BAR, scale=1)

    QR_ROWS = [
        533057407, 273953857, 390160733, 392010077, 390611805, 274426177, 534074751, 923136,
        528201898, 213206897, 242542000, 244408570, 343709708, 328418289, 484261372, 355612466,
        418684428, 305385077, 318519572, 369697666, 316968951, 1792287, 534559580, 273363730,
        391948790, 391864205, 391181566, 274280810, 534416092
    ]

    def draw_qr(start_x, start_y, scale=6, fg=C_INK, bg=C_BG):
        hi_fg, lo_fg = (fg >> 8) & 0xFF, fg & 0xFF
        hi_bg, lo_bg = (bg >> 8) & 0xFF, bg & 0xFF
        on_mod = bytearray([hi_fg, lo_fg] * scale)
        off_mod = bytearray([hi_bg, lo_bg] * scale)
        qr_len = len(QR_ROWS)
        cur_y = start_y
        for r_val in QR_ROWS:
            line = bytearray()
            for c in range(qr_len - 1, -1, -1):
                is_black = (r_val >> c) & 1
                line.extend(on_mod if is_black else off_mod)
            for _ in range(scale):
                try: lcd.lcd_write(line, start_x, cur_y, start_x + (qr_len * scale) - 1, cur_y)
                except: pass
                cur_y += 1

    def draw_qr_hex(rows_hex, qr_size, center_y=80):
        if not rows_hex or not qr_size:
            draw_qr(73, center_y, scale=6, fg=C_INK, bg=C_BG)
            return center_y + (len(QR_ROWS) * 6)
        scale = max(2, min(6, 260 // qr_size))
        total_w = qr_size * scale
        start_x = max(4, (320 - total_w) // 2)
        hi_fg, lo_fg = (C_INK >> 8) & 0xFF, C_INK & 0xFF
        hi_bg, lo_bg = (C_BG >> 8) & 0xFF, C_BG & 0xFF
        on_mod = bytearray([hi_fg, lo_fg] * scale)
        off_mod = bytearray([hi_bg, lo_bg] * scale)
        cur_y = center_y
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
                try: lcd.lcd_write(line, start_x, cur_y, start_x + total_w - 1, cur_y)
                except: pass
                cur_y += 1
        return cur_y

    def render_screen(cfg):
        # 1. Limpiar canvas completo
        fill_rect(0, 0, 319, 479, C_BG)

        # 2. Barra de estado superior en Azul Marino
        update_header(vol)

        # 3. Barra de pie inferior en Azul Marino + linea roja
        fill_rect(0, 440, 319, 479, C_BAR)
        fill_rect(10, 435, 309, 437, C_RED)
        # Pie limpio sin 'AUTONOMO'
        draw_centered_str(452, "SHEERIT.CO", C_BG, C_BAR, scale=1)

        is_ready = cfg.get("configured", False)
        b_name = cfg.get("business_name", "SIN VINCULAR").strip()
        p_key = cfg.get("phone_key", "").strip()

        if is_ready and b_name != "SIN VINCULAR":
            # --- MODO COMERCIO ACTIVO ---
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
                draw_centered_str(370, "COMERCIO VERIFICADO", C_RED, C_BG, scale=1)
                draw_centered_str(395, "ESCANEAME PARA PAGAR", C_INK, C_BG, scale=1)
        else:
            # --- MODO FABRICA: VINCULAR EN SHEERIT.CO ---
            draw_centered_str(50, "CONFIGURA TU SOUNDBOX", C_RED, C_BG, scale=2)

            # QR de vinculacion web (universal desde la nube o fallback)
            act_rows = cfg.get("activation_qr_rows_hex", [])
            act_size = cfg.get("activation_qr_size", 0)
            if act_rows and act_size:
                draw_qr_hex(act_rows, act_size, center_y=85)
            else:
                draw_qr(73, 85, scale=6, fg=C_INK, bg=C_BG)

            draw_centered_str(275, "VINCULA EN SHEERIT.CO", C_BAR, C_BG, scale=1)
            draw_centered_str(305, "ESCANEA CON TU CELULAR", C_INK, C_BG, scale=1)
            draw_centered_str(345, "ID: " + imei, C_INK, C_BG, scale=1)
            draw_centered_str(375, "LISTO PARA ACTIVAR", C_RED, C_BG, scale=1)

    # 7. Cargar configuracion actual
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
        "payment_history": []
    }
    try:
        with open('/usr/config.json', 'r') as f:
            loaded = ujson.load(f)
            if isinstance(loaded, dict):
                CURRENT_CONFIG.update(loaded)
    except:
        pass

    vol = CURRENT_CONFIG.get("volume", 11)
    last_activity_ms = utime.ticks_ms()
    is_dimmed = False
    is_first_sync = True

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
        try:
            r = Power.powerReason()
            return str(r)
        except:
            return "0"

    def get_mem_free():
        try:
            return int(gc.mem_free())
        except:
            return -1

    def sanitize_hash(h):
        out = ""
        for ch in str(h or ""):
            if ("0" <= ch <= "9") or ("a" <= ch <= "f") or ("A" <= ch <= "F"):
                out += ch
        return out

    boot_reason_str = get_boot_reason()
    CURRENT_CONFIG["config_hash"] = sanitize_hash(CURRENT_CONFIG.get("config_hash", ""))
    log_power_event("BOOT_R" + boot_reason_str)

    def wake_display():
        global last_activity_ms, is_dimmed
        last_activity_ms = utime.ticks_ms()
        if is_dimmed:
            try: lcd.lcd_brightness(2)
            except: pass
            is_dimmed = False

    def fmt_cop(amount):
        s = str(int(amount or 0))
        parts = []
        while len(s) > 3:
            parts.insert(0, s[-3:])
            s = s[:-3]
        parts.insert(0, s)
        return "$" + ".".join(parts)

    render_screen(CURRENT_CONFIG)

    def speak_text(msg):
        try:
            from audio import TTS
            tts = TTS(0)
            tts.play(1, 0, 2, msg)
        except:
            pass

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

    def play_voice_api(amount=0, fallback_text=""):
        res = None
        downloaded = False
        try:
            import request
            url = "https://sheerit.co/api/soundbox/tts?amount=" + str(int(amount or 0))
            res = request.get(url, timeout=10)
            if res.status_code == 200:
                raw = read_response_bytes(res)
                if len(raw) > 1000:
                    with open('/usr/last_pay.wav', 'wb') as wf:
                        wf.write(raw)
                    if uos.stat('/usr/last_pay.wav')[6] > 1000:
                        downloaded = True
        except:
            pass
        finally:
            if res:
                try: res.close()
                except: pass
            gc.collect()

        try:
            if downloaded or ('last_pay.wav' in uos.listdir('/usr') and uos.stat('/usr/last_pay.wav')[6] > 1000):
                aud.setVolume(vol)
                aud.play(2, 1, '/usr/last_pay.wav')
                return True
        except:
            pass
        if fallback_text:
            speak_text(fallback_text)
        return False

    def announce_payment(amount):
        wake_display()
        try:
            # Pantalla verde de pago recibido
            fill_rect(10, 80, 309, 320, 0x07E0)
            draw_centered_str(140, "PAGO RECIBIDO", C_INK, 0x07E0, scale=2)
            draw_centered_str(190, fmt_cop(amount), C_INK, 0x07E0, scale=3)
            draw_centered_str(255, "NEQUI / BRE-B", C_INK, 0x07E0, scale=1)
        except:
            pass
        play_voice_api(amount, "Recibiste un pago de " + str(amount) + " pesos")
        utime.sleep(5)
        render_screen(CURRENT_CONFIG)

    def show_payment_history():
        wake_display()
        try:
            fill_rect(10, 60, 309, 360, C_BAR)
            fill_rect(14, 64, 305, 356, C_BG)
            draw_centered_str(80, "ULTIMOS PAGOS", C_BAR, C_BG, scale=2)
            hist = CURRENT_CONFIG.get("payment_history", [])
            if not hist:
                draw_centered_str(185, "SIN PAGOS AUN", C_GRY, C_BG, scale=2)
            else:
                y_pos = 140
                idx = 1
                for amt in hist[:3]:
                    draw_centered_str(y_pos, str(idx) + ". " + fmt_cop(amt), C_INK, C_BG, scale=2)
                    y_pos += 52
                    idx += 1
        except:
            pass
        last_amt = int(CURRENT_CONFIG.get("last_payment_amount", 0) or 0)
        if 'last_pay.wav' in uos.listdir('/usr') and uos.stat('/usr/last_pay.wav')[6] > 1000:
            try:
                aud.setVolume(vol)
                aud.play(2, 1, '/usr/last_pay.wav')
            except:
                play_voice_api(last_amt, "Ultimo pago recibido")
        else:
            play_voice_api(last_amt, "SheerIT listo para recibir pagos")
        utime.sleep(4)
        render_screen(CURRENT_CONFIG)

    def perform_ota_update(fw_url, expected_size, new_ver):
        res = None
        try:
            import request
            fill_rect(10, 120, 309, 280, C_BAR)
            draw_centered_str(165, "ACTUALIZANDO OTA", C_CYAN, C_BAR, scale=2)
            draw_centered_str(215, "VERSION " + str(new_ver), C_BG, C_BAR, scale=1)

            res = request.get(fw_url, timeout=15)
            if res.status_code != 200:
                render_screen(CURRENT_CONFIG)
                return False

            raw = read_response_bytes(res)

            if len(raw) < 5000:
                render_screen(CURRENT_CONFIG)
                return False
            if expected_size > 0 and len(raw) != expected_size:
                render_screen(CURRENT_CONFIG)
                return False
            if (b"FW_VERSION" not in raw) or (b"SHEERIT_OS_RUNNING" not in raw):
                render_screen(CURRENT_CONFIG)
                return False

            with open('/usr/main.py.new', 'wb') as f:
                f.write(raw)

            if uos.stat('/usr/main.py.new')[6] != len(raw):
                render_screen(CURRENT_CONFIG)
                return False

            files = uos.listdir('/usr')
            if 'main.py.bak' in files:
                try: uos.remove('/usr/main.py.bak')
                except: pass
            if 'main.py' in files:
                uos.rename('/usr/main.py', '/usr/main.py.bak')
            uos.rename('/usr/main.py.new', '/usr/main.py')
            Power.powerRestart()
            return True
        except:
            render_screen(CURRENT_CONFIG)
            return False
        finally:
            if res:
                try: res.close()
                except: pass
            gc.collect()

    # 8. Sincronizacion Cloud por 4G / Internet (sheerit.co)
    def check_cloud_sync():
        global is_first_sync
        res = None
        try:
            import request
            vb_now = Power.getVbatt()
            url = (
                "https://sheerit.co/api/soundbox/" + imei + "/status"
                + "?fw=" + FW_VERSION
                + "&batt=" + str(get_batt_pct())
                + "&vbatt=" + str(vb_now)
                + "&csq=" + str(get_signal_csq())
                + "&mem=" + str(get_mem_free())
                + "&reason=" + boot_reason_str
                + ("&boot=1" if is_first_sync else "")
                + "&hash=" + sanitize_hash(CURRENT_CONFIG.get("config_hash", ""))
            )
            res = request.get(url, timeout=5)
            if res.status_code == 200:
                is_first_sync = False
                data = res.json()
                if isinstance(data, dict):
                    if data.get("force_reboot"):
                        Power.powerRestart()
                        return True

                    cloud_fw_ver = str(data.get("fw_version", "") or "").strip()
                    cloud_fw_url = str(data.get("fw_url", "") or "").strip()
                    cloud_fw_size = int(data.get("fw_size", 0) or 0)
                    if cloud_fw_url and ((cloud_fw_ver and cloud_fw_ver != FW_VERSION) or data.get("force_ota")):
                        perform_ota_update(cloud_fw_url, cloud_fw_size, cloud_fw_ver or FW_VERSION)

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
                            try:
                                with open('/usr/config.json', 'w') as f:
                                    ujson.dump(CURRENT_CONFIG, f)
                            except: pass
                            wake_display()
                            render_screen(CURRENT_CONFIG)

                    cloud_pay_id = str(data.get("last_payment_id", "") or "")
                    cloud_pay_amt = int(data.get("last_payment_amount", 0) or 0)
                    loc_pay_id = str(CURRENT_CONFIG.get("last_payment_id", "") or "")
                    if cloud_pay_id and cloud_pay_id != loc_pay_id and cloud_pay_amt > 0:
                        CURRENT_CONFIG["last_payment_id"] = cloud_pay_id
                        CURRENT_CONFIG["last_payment_amount"] = cloud_pay_amt
                        hist = list(CURRENT_CONFIG.get("payment_history", []))
                        hist.insert(0, cloud_pay_amt)
                        CURRENT_CONFIG["payment_history"] = hist[:3]
                        try:
                            with open('/usr/config.json', 'w') as f:
                                ujson.dump(CURRENT_CONFIG, f)
                        except: pass
                        announce_payment(cloud_pay_amt)
                        return True
                    return changed
        except:
            pass
        finally:
            if res:
                try: res.close()
                except: pass
            gc.collect()
        return False

    # Sincronizacion inicial inmediata al arrancar
    check_cloud_sync()

    # 9. Manejador de Botones Fisicos
    BOOT_MS = utime.ticks_ms()
    GRACE_MS = 6000
    last_play = 0

    def on_key(event):
        global vol, last_play
        try:
            st, r, c = event[0], event[1], event[2]
            now = utime.ticks_ms()
            if utime.ticks_diff(now, BOOT_MS) < GRACE_MS:
                return
            if st == 1:
                wake_display()
                if r == 1 and c == 1:
                    vol = min(11, vol + 1)
                    aud.setVolume(vol)
                    update_header(vol)
                elif r == 4 and c == 1:
                    vol = max(1, vol - 1)
                    aud.setVolume(vol)
                    update_header(vol)
                elif utime.ticks_diff(now, last_play) > 2000:
                    last_play = now
                    show_payment_history()
        except:
            pass

    try:
        kp = KeyPad()
        kp.init()
        kp.set_callback(on_key)
    except:
        pass

    print('SHEERIT_OS_RUNNING')

    loop_count = 0
    while True:
        utime.sleep(10)
        loop_count += 1
        # 0. Proteccion contra caida critica de voltaje en ejecucion
        try:
            if Power.getVbatt() < 2950:
                log_power_event("LOW_BATT_PAUSE")
                try: lcd.lcd_brightness(0)
                except: pass
                while Power.getVbatt() < 3150:
                    utime.sleep(5)
                try: lcd.lcd_brightness(1 if is_dimmed else 2)
                except: pass
        except: pass
        # 1. Consultar sincronizacion ligera en la nube cada 10 seg
        try: check_cloud_sync()
        except: pass
        # 2. Actualizar barra superior (bateria y senal) cada ~60 seg
        if loop_count % 6 == 0:
            try: update_header(vol)
            except: pass
        # 3. Atenuar pantalla tras 3 minutos de inactividad
        if (not is_dimmed) and utime.ticks_diff(utime.ticks_ms(), last_activity_ms) > 180000:
            try: lcd.lcd_brightness(1)
            except: pass
            is_dimmed = True

except Exception as err:
    try:
        with open('/usr/crash.log', 'w') as f:
            sys.print_exception(err, f)
    except:
        pass
    while True:
        import utime
        utime.sleep(5)
