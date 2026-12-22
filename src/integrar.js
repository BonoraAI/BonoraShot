// Liga ou desliga a tecla Print e a extensão pelo terminal: bonorashot gnome ligar|desligar
import {exit, programArgs} from 'system';
import * as Gnome from './lib/gnome.js';

const ligar = {ligar: true, on: true, desligar: false, off: false}[programArgs[0]];
if (ligar === undefined) { printerr('bonorashot gnome ligar|desligar  (on|off)'); exit(2); }
if (!Gnome.temGnome()) { printerr('GNOME não encontrado / GNOME not found'); exit(1); }
Gnome.ligarAtalho(ligar);
Gnome.ligarExtensao(ligar);
