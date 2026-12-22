"""Cenários do BonoraShot. Chamado por rodar.sh, dentro do GNOME isolado."""
import json, os, subprocess, sys, time
from gi.repository import Gio, GLib
T, P, IMG, CEN = (os.environ[k] for k in ('T', 'P', 'IMGDIR', 'CENARIO'))
ID = 'br.com.bonora.BonoraShot'
bus = Gio.bus_get_sync(Gio.BusType.SESSION)
ruins = 0
def sh(*a): return subprocess.run(a, capture_output=True, text=True).stdout.strip()
def chamar(dest, obj, iface, met, args=None):
    return bus.call_sync(dest, obj, iface, met, args, None, 0, 15000, None).unpack()
def ev(js):
    try: ok, r = chamar('org.gnome.Shell', '/org/gnome/Shell', 'org.gnome.Shell', 'Eval', GLib.Variant('(s)', (js,)))
    except GLib.Error: return None
    if not ok: print('  Eval:', r)
    return json.loads(r) if ok and r else None
def ok(nome, c, extra=''):
    global ruins
    ruins += not c
    print(('ok     ' if c else 'FALHOU ') + nome, extra if not c else '', flush=True)
def esperar(f, s=12):
    fim = time.time() + s
    while time.time() < fim:
        r = f()
        if r: return r
        time.sleep(.1)
    return f()
def foto(n): chamar('org.gnome.Shell.Screenshot', '/org/gnome/Shell/Screenshot', 'org.gnome.Shell.Screenshot', 'Screenshot', GLib.Variant('(bbs)', (False, False, f'{IMG}/{n}.png')))
def janelas(): return ev(f'global.get_window_actors().map(a=>a.meta_window).filter(w=>w.get_wm_class()==="{ID}").map(w=>({{t:w.get_title(),fs:w.is_fullscreen(),foco:w.has_focus(),m:w.get_monitor(),x:w.get_frame_rect().x,l:w.get_frame_rect().width,a:w.get_frame_rect().height}}))') or []
def telas(): return [j for j in janelas() if j['fs'] and j['l']]  # largura 0 = ainda não desenhada
def ponteiro(x, y): ev(f'globalThis.vp.notify_absolute_motion(GLib.get_monotonic_time(),{x},{y})'); time.sleep(.03)
def botao(b): ev(f'globalThis.vp.notify_button(GLib.get_monotonic_time(),1,{b})'); time.sleep(.04)
def clicar(x, y): ponteiro(x, y); ponteiro(x + 1, y); botao(1); botao(0); time.sleep(.15)
def arrastar(x0, y0, x1, y1, n=8):
    ponteiro(x0, y0); botao(1)
    for i in range(1, n + 1): ponteiro(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)
    botao(0); time.sleep(.25)
def tecla(*ks):
    for k, s in [(k, 1) for k in ks] + [(k, 0) for k in reversed(ks)]:
        ev(f'globalThis.vk.notify_keyval(GLib.get_monotonic_time(),Clutter.KEY_{k},{s})'); time.sleep(.03)
    time.sleep(.15)
def digitar(t):
    for c in t: tecla({' ': 'space'}.get(c, c))
def capturas():
    d = os.path.expanduser('~/Imagens/Capturas de tela'); return sorted(os.path.join(d, f) for f in os.listdir(d)) if os.path.isdir(d) else []
def permitir():
    chamar('org.freedesktop.impl.portal.PermissionStore', '/org/freedesktop/impl/portal/PermissionStore', 'org.freedesktop.impl.portal.PermissionStore', 'SetPermission', GLib.Variant('(sbssas)', ('screenshot', True, 'screenshot', ID, ['yes'])))
def abrir(n=1, como='Print'):
    t = time.time()
    if como == 'Print': tecla('Print')
    else: sh('gapplication', 'action', ID, 'capturar')
    r = esperar(lambda: len(telas()) >= n)
    time.sleep(.5)
    return r and time.time() - t - .5
def area_transferencia(arq):
    r = ev("""(()=>{const c=St.Clipboard.get_default();globalThis.clip=null;c.get_content(St.ClipboardType.CLIPBOARD,'image/png',(_c,b)=>{globalThis.clip=b?.get_size()??0;if(b?.get_size())GLib.file_set_contents('%s',b.toArray());});return JSON.stringify(c.get_mimetypes(St.ClipboardType.CLIPBOARD));})()""" % arq)
    n = esperar(lambda: ev('globalThis.clip'), 4) or 0
    return r, n
def tam(arq):
    from PIL import Image
    with Image.open(arq) as i: return i.size

if CEN == 'escala': sh('gsettings', 'set', 'org.gnome.mutter', 'experimental-features', "['scale-monitor-framebuffer']")
sh('gsettings', 'set', 'org.gnome.system.wsdd', 'display-mode', 'disabled')  # senão o Nautilus deixa um serviço de rede para trás
sh('gsettings', 'set', 'org.gnome.desktop.input-sources', 'sources', "[('xkb', 'br')]")
sh('gsettings', 'set', 'org.gnome.shell', 'welcome-dialog-last-shown-version', '99')
sh('gsettings', 'set', 'org.gnome.desktop.interface', 'color-scheme', 'prefer-dark')
sh('gsettings', 'set', 'org.gnome.desktop.interface', 'accent-color', 'orange')
SK, MK = 'org.gnome.shell.keybindings', 'org.gnome.settings-daemon.plugins.media-keys'
antes = [sh('gsettings', 'get', SK, 'show-screenshot-ui'), sh('gsettings', 'get', MK, 'custom-keybindings'), sh('gsettings', 'get', 'org.gnome.shell', 'enabled-extensions')]
sh('bonorashot', 'gnome', 'ligar')
if CEN == 'sem-extensao': sh('gsettings', 'set', 'org.gnome.shell', 'enabled-extensions', '[]')
log = open(f'{T}/log', 'w')
shell = subprocess.Popen(['gnome-shell', '--headless', '--unsafe-mode', '--no-x11', '--wayland-display=wayland-9', '--mode=ubuntu', *os.environ['MONITORES'].split()], stdout=log, stderr=log)
gsd = None
try:
    ok('GNOME isolado', esperar(lambda: ev('Main.layoutManager._startingUp') is False, 40))
    gsd = subprocess.Popen(['/usr/libexec/gsd-media-keys'], stdout=log, stderr=log)
    ev('Main.overview.hide()')
    ev('globalThis.Clutter=imports.gi.Clutter;globalThis.St=imports.gi.St;globalThis.GLib=imports.gi.GLib;1')
    pronto = ev('(()=>{const s=global.stage.context.get_backend().get_default_seat();globalThis.vp=s.create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);globalThis.vk=s.create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);return true})()')
    ok('teclado e ponteiro de teste', pronto)
    if not pronto: sys.exit(1)
    time.sleep(1.5)
    if CEN != 'sem-extensao': ok('extensao ligada', ev('Main.extensionManager.lookup("bonorashot@bonoraai.github.io")?.state') == 1, ev('Main.extensionManager.lookup("bonorashot@bonoraai.github.io")?.error'))
    if CEN != 'principal': permitir()
    exec(open(f'{P}/testes/cenarios/{CEN}.py').read())
finally:
    if CEN == 'principal':
        sh('bonorashot', 'gnome', 'desligar')
        depois = [sh('gsettings', 'get', SK, 'show-screenshot-ui'), sh('gsettings', 'get', MK, 'custom-keybindings'), sh('gsettings', 'get', 'org.gnome.shell', 'enabled-extensions')]
        ok('desfazer devolve os ajustes', antes == depois, f'{antes} {depois}')
        ok('desfazer apaga o que guardou', not os.path.exists(f'{T}/cfg/bonorashot/atalho.json'))
    for p in (gsd, shell):
        if p: p.kill()
print('RESULTADO', 'tudo certo' if not ruins else f'{ruins} falha(s)')
sys.exit(bool(ruins))
