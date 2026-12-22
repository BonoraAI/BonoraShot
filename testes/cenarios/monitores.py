# Dois monitores, com a extensão: uma janela em cada, sem animação, uma área por vez.
ev(f"""(()=>{{globalThis.escalas=[];global.window_manager.connect('map',(_w,a)=>{{if(a.meta_window.get_wm_class()==='{ID}')globalThis.escalas.push([a.scale_x,a.opacity])}});global.window_manager.connect('destroy',(_w,a)=>{{if(a.meta_window.get_wm_class()==='{ID}')globalThis.escalas.push([a.scale_x,a.opacity])}});return 1}})()""")
ok('uma tela por monitor', abrir(2), janelas()); j = telas(); ok('monitores certos', sorted(t['m'] for t in j) == [0, 1], j)
foto('m1-dois')
arrastar(300, 300, 700, 600); arrastar(2200, 200, 2500, 500); foto('m2-segundo')
tecla('Control_L', 'c'); esperar(lambda: not telas()); area_transferencia(f'{IMG}/m3-copiada.png')
ok('copia do segundo monitor', tam(f'{IMG}/m3-copiada.png') == (300, 300), tam(f'{IMG}/m3-copiada.png'))
time.sleep(.5); e = ev('globalThis.escalas'); print('  animacao:', e)
ok('sem animacao ao abrir e fechar', e and all(x == [1, 255] for x in e), e)
