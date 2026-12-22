# Atalhos, ajuste fino, diálogos, preferências e busca.
ok('Print abre', abrir()); 
arrastar(400, 300, 700, 500, 6)
arrastar(700, 500, 800, 600); arrastar(500, 400, 550, 430)   # alça e mover
tecla('Right'); tecla('Control_L', 'Down'); tecla('Shift_L', 'Right')
tecla('Control_L', 's'); esperar(lambda: capturas())
ok('alca, mover e setas', capturas() and tam(capturas()[-1]) == (401, 300), capturas() and tam(capturas()[-1]))
cfg = json.load(open(f'{T}/cfg/bonorashot/config.json')); ok('posicao final', [cfg['area'][k] for k in 'xyla'] == [451, 340, 401, 300], cfg['area'])
time.sleep(1); abrir(); ponteiro(300, 300)
ev('globalThis.vk.notify_keyval(GLib.get_monotonic_time(),Clutter.KEY_Control_L,1)'); arrastar(300, 300, 520, 410)
ev('globalThis.vk.notify_keyval(GLib.get_monotonic_time(),Clutter.KEY_Control_L,0)')
ok('Ctrl ao selecionar copia direto', esperar(lambda: not telas(), 5)); n = area_transferencia(f'{T}/c.png')[1]
ok('tamanho copiado', n and tam(f'{T}/c.png') == (220, 110), n and tam(f'{T}/c.png'))
abrir(); tecla('Control_L', 'a'); foto('t1-tela-cheia'); tecla('Control_L', 'c'); esperar(lambda: not telas()); area_transferencia(f'{T}/c.png')
ok('Ctrl+A pega tudo', tam(f'{T}/c.png') == (1920, 1080), tam(f'{T}/c.png'))
abrir(); arrastar(400, 300, 900, 600); tecla('Control_L', 'Shift_L', 's'); time.sleep(2); foto('t2-salvar')
ok('dialogo de salvar', len(ev('global.get_window_actors().map(a=>a.meta_window.get_title())') or []) >= 1)
tecla('Escape'); time.sleep(.8); ok('cancelar o dialogo mantem a captura', telas(), janelas())
tecla('Control_L', 'p'); time.sleep(2); foto('t3-imprimir'); tecla('Escape'); time.sleep(.8); ok('cancelar a impressao mantem a captura', telas(), janelas())
tecla('Escape'); ok('fechou', esperar(lambda: not telas()))
sh('gapplication', 'action', ID, 'preferencias'); time.sleep(2); foto('t4-preferencias'); ok('preferencias', janelas()); tecla('Escape'); ok('preferencias fecham', esperar(lambda: not janelas(), 5), janelas())
