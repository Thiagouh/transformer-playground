/* Transformer 3D — vocabulário e frases de treino.
   As palavras ficam em grupos (bichos, comidas, lugares…) e as frases nascem de moldes que combinam grupos com sentido:
   “a vaca comeu capim”, nunca “a vaca leu capim”. É daí que o modelo tira o que sabe. Semente fixa = sempre as mesmas frases.
   Palavra nova: ponha no grupo certo. Quem vem antes no grupo aparece mais nas frases. Sem DOM: testado em tests/run.js. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.TPV = factory(root.TPE);
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';
  const L = s => s.trim().split(/\s+/);
  // grupos de nomes: { m: masculinos, f: femininos }
  const G = {
    bicho: { m: 'gato cachorro cavalo coelho macaco pato rato leão porco boi tigre elefante urso lobo sapo galo burro bode camelo jacaré canguru esquilo touro lagarto pinguim', f: 'gata vaca galinha ovelha onça cabra zebra girafa raposa tartaruga cobra formiga aranha égua capivara' },
    voador: { m: 'pássaro papagaio gavião morcego beija-flor', f: 'coruja borboleta abelha pomba arara' },
    nadador: { m: 'peixe tubarão golfinho polvo', f: 'baleia foca' },
    gente: { m: 'menino homem pai avô irmão amigo filho tio vizinho primo bebê rei príncipe', f: 'menina mulher mãe avó irmã amiga filha tia vizinha prima rainha princesa' },
    bebida: { m: 'leite suco café chá vinho refrigerante', f: 'água vitamina limonada' },
    prato: { m: 'peixe pão bolo queijo arroz feijão macarrão frango ovo chocolate sorvete biscoito milho sanduíche hambúrguer churrasco pastel doce', f: 'pizza carne sopa salada torta tapioca pipoca batata' },
    fruta: { m: 'abacaxi morango mamão melão limão coco tomate', f: 'banana maçã laranja uva manga melancia pera goiaba' },
    lugar: { m: 'parque mercado jardim hospital restaurante cinema teatro museu quintal circo zoológico shopping hotel aeroporto estádio sítio escritório', f: 'praça escola casa praia rua cidade fazenda cozinha igreja biblioteca padaria feira floresta farmácia loja montanha universidade fábrica' },
    agua: { m: 'mar rio lago', f: 'piscina' },
    veiculo: { m: 'carro ônibus trem avião caminhão barco navio táxi metrô helicóptero foguete', f: 'moto bicicleta ambulância' },
    leitura: { m: 'livro jornal poema bilhete', f: 'carta história revista' },
    coisa: { m: 'brinquedo presente celular relógio computador lápis caderno guarda-chuva travesseiro espelho', f: 'bola boneca mochila caneta chave mesa cadeira lâmpada foto caixa pipa' },
    roupa: { m: 'vestido chapéu casaco sapato tênis cinto', f: 'camisa calça saia blusa meia bota jaqueta luva' },
    som: { m: 'violão piano tambor violino', f: 'flauta guitarra bateria sanfona' },
    corpo: { m: 'pé braço dedo joelho nariz cabelo dente', f: 'mão perna cabeça orelha boca barriga' },
    movel: { m: 'sofá tapete chão', f: 'cama rede grama' },
  };
  const NOMES = {}; Object.entries(G).forEach(([k, g]) => { NOMES[k] = L(g.m).map((w, i) => [w, 'm', i]).concat(L(g.f).map((w, i) => [w, 'f', i])).sort((a, b) => a[2] - b[2]); });

  // o que cada um faz de seu: [quem, ação, …]. É conhecimento de mundo, e o modelo precisa decorá-lo
  const COME = { gato: 'peixe ração', gata: 'peixe ração', cachorro: 'ração osso carne', cavalo: 'capim cenoura', vaca: 'capim', boi: 'capim', ovelha: 'capim', cabra: 'capim folha', coelho: 'cenoura folha', macaco: 'banana', rato: 'queijo', porco: 'milho batata', galinha: 'milho', galo: 'milho', pato: 'milho pão', leão: 'carne', tigre: 'carne', onça: 'carne', lobo: 'carne', jacaré: 'carne peixe', urso: 'mel peixe', elefante: 'folha capim', girafa: 'folha', zebra: 'capim', esquilo: 'semente', pássaro: 'semente', papagaio: 'semente fruta', arara: 'fruta semente', pomba: 'pão milho', pinguim: 'peixe', foca: 'peixe', tartaruga: 'folha', sapo: 'mosca', aranha: 'mosca', formiga: 'folha açúcar', capivara: 'capim', burro: 'capim milho' };
  const BEBE = { gato: 'leite', gata: 'leite', bebê: 'leite', menina: 'leite suco', menino: 'água suco', cachorro: 'água', cavalo: 'água', vaca: 'água', pai: 'café', avô: 'café', mãe: 'chá café', avó: 'chá', homem: 'café vinho', rainha: 'chá', rei: 'vinho' };
  const VOZ = { gato: 'miou', gata: 'miou', cachorro: 'latiu', leão: 'rugiu', tigre: 'rugiu', galo: 'cantou', pássaro: 'cantou', lobo: 'uivou', bebê: 'chorou', vaca: 'mugiu', boi: 'mugiu', papagaio: 'falou' };
  const OFICIO = [['professor', 'professora', 'ensinou matemática|ensinou história|ensinou ciência', 'na escola|na universidade'], ['aluno', 'aluna', 'estudou matemática|estudou história|estudou português|estudou ciência', 'na escola|na biblioteca'], ['médico', 'médica', 'ajudou o paciente|examinou o paciente', 'no hospital'], ['enfermeiro', 'enfermeira', 'ajudou o paciente|cuidou do paciente', 'no hospital'],
    ['cozinheiro', 'cozinheira', 'preparou a sopa|preparou o arroz|preparou o almoço|preparou o jantar', 'no restaurante|na cozinha'], ['padeiro', 'padeira', 'vendeu o pão|preparou o pão|preparou o bolo', 'na padaria'], ['cantor', 'cantora', 'cantou a música', 'no teatro|na festa'], ['ator', 'atriz', 'ensaiou a peça', 'no teatro'], ['jogador', 'jogadora', 'chutou a bola|marcou o gol', 'no estádio'],
    ['pescador', '', 'pescou o peixe', 'no mar|no rio'], ['motorista', '', 'dirigiu o ônibus|dirigiu o táxi|dirigiu o caminhão', 'na rua|na cidade'], ['piloto', '', 'pilotou o avião|pilotou o helicóptero', 'no aeroporto'], ['bombeiro', '', 'apagou o fogo', 'na casa|na floresta'], ['policial', '', 'prendeu o ladrão', 'na rua|na cidade'], ['jardineiro', '', 'plantou a flor|regou a flor|plantou a árvore', 'no jardim'],
    ['fazendeiro', '', 'plantou o milho|plantou o feijão|cuidou da vaca', 'na fazenda'], ['carteiro', '', 'entregou a carta', 'na casa|na rua'], ['pintor', 'pintora', 'pintou o quadro|pintou a parede', 'no museu|na casa'], ['engenheiro', 'engenheira', 'construiu a ponte|construiu o prédio', 'na cidade'], ['cientista', '', 'estudou o planeta|estudou a estrela', 'no laboratório|na universidade'], ['mecânico', '', 'consertou o carro|consertou a moto', 'na oficina'],
    ['garçom', '', 'serviu o almoço|serviu o jantar', 'no restaurante'], ['dentista', '', 'examinou o dente', 'no hospital'], ['palhaço', '', 'contou a piada', 'no circo'], ['astronauta', '', 'pilotou o foguete|visitou a lua', 'no espaço'], ['programador', 'programadora', 'usou o computador|escreveu o programa', 'no escritório'], ['escritor', 'escritora', 'escreveu o livro|escreveu o poema', 'na biblioteca'], ['bailarina', '', 'dançou a valsa', 'no teatro']];
  const FEM = new Set(['bailarina']);
  // adjetivos: [masculino, feminino]
  const ADJ = {
    cor: ['preto preta', 'branco branca', 'azul azul', 'vermelho vermelha', 'amarelo amarela', 'verde verde', 'marrom marrom', 'roxo roxa', 'rosa rosa', 'cinza cinza'].map(L), pelo: ['preto preta', 'branco branca', 'marrom marrom', 'cinza cinza'].map(L),
    jeito: ['pequeno pequena', 'grande grande', 'bonito bonita', 'rápido rápida', 'velho velha', 'forte forte', 'manso mansa', 'bravo brava'].map(L), estado: ['feliz feliz', 'cansado cansada', 'triste triste', 'doente doente', 'calmo calma', 'assustado assustada', 'sozinho sozinha'].map(L),
    gosto: ['gostoso gostosa', 'quente quente', 'frio fria', 'fresco fresca', 'salgado salgada', 'pronto pronta'].map(L), novo: ['novo nova', 'velho velha', 'caro cara', 'barato barata', 'bonito bonita', 'pesado pesada', 'quebrado quebrada'].map(L),
  };
  const PLURAL = [['gatos', 'm'], ['cachorros', 'm'], ['filhos', 'm'], ['livros', 'm'], ['irmãos', 'm'], ['carros', 'm'], ['amigos', 'm'], ['bolas', 'f'], ['filhas', 'f'], ['maçãs', 'f'], ['bananas', 'f'], ['bonecas', 'f'], ['galinhas', 'f'], ['vacas', 'f']];
  const NUM = [['dois', 'duas'], ['três', 'três'], ['quatro', 'quatro'], ['cinco', 'cinco'], ['muitos', 'muitas'], ['dez', 'dez']];
  const NATUREZA = ['o sol brilhou no céu', 'a lua brilhou no céu', 'a estrela brilhou no céu', 'a chuva caiu na cidade', 'a chuva caiu na floresta', 'o vento derrubou a árvore', 'a neve caiu na montanha', 'a nuvem cobriu o sol', 'a flor nasceu no jardim', 'a árvore cresceu na floresta', 'o dia está quente', 'a noite está fria', 'o dia está frio', 'a noite está calma'];
  // as 16 primeiras são as do começo do site; todas as 32 também estão no treino, e são as que as telas mostram
  const VITRINE = ['o gato bebeu leite', 'o gato comeu peixe', 'o gato gosta de peixe', 'o cachorro bebeu água', 'o cachorro comeu ração', 'o cachorro gosta de ração', 'a menina bebeu leite', 'o menino bebeu água', 'a menina comeu peixe', 'o gato viu o cachorro', 'o cachorro viu o gato', 'a menina viu o gato no parque', 'o menino sentou no banco da praça', 'a menina sentou no banco do parque', 'o menino depositou dinheiro no banco', 'a menina guardou dinheiro no banco',
    'a vaca comeu capim na fazenda', 'o macaco comeu banana', 'o coelho comeu cenoura', 'o rato comeu queijo', 'o pássaro voou no céu', 'o peixe nadou no rio', 'a professora ensinou matemática na escola', 'o médico ajudou o paciente no hospital', 'o cozinheiro preparou a sopa no restaurante', 'a menina leu o livro na biblioteca', 'o menino chutou a bola no parque', 'a avó bebeu chá', 'o pai dirigiu o carro', 'a mãe comprou pão na padaria', 'o sol brilhou no céu', 'o menino tem dois gatos'];

  const NO = { m: 'no', f: 'na' }, DO = { m: 'do', f: 'da' }, O = { m: 'o', f: 'a' }, UM = { m: 'um', f: 'uma' };
  /* ---------- moldes: cada um devolve uma frase sem o ponto. `c` sorteia ---------- */
  const np = n => `${O[n[1]]} ${n[0]}`, em = n => `${NO[n[1]]} ${n[0]}`, com = (n, a) => a[n[1] === 'm' ? 0 : 1];
  const quem = c => c.nome(c.r() < 0.72 ? 'gente' : 'bicho'), fauna = c => c.nome(c.r() < 0.7 ? 'bicho' : c.r() < 0.6 ? 'voador' : 'nadador');
  const dono = (c, mapa) => { const w = c.menos(Object.keys(mapa), x => x, 0.5); return [w, c.genero(w)]; };
  const MOLDES = [
    [9, c => { const b = dono(c, COME); return `${np(b)} ${c.um(['comeu', 'comeu', 'gosta de', 'come'])} ${c.um(L(COME[b[0]]))}`; }],
    [6, c => { const b = dono(c, BEBE); return `${np(b)} ${c.um(['bebeu', 'bebeu', 'bebeu', 'bebe', 'gosta de'])} ${c.um(L(BEBE[b[0]]))}`; }],
    [5, c => `${np(c.nome('gente'))} ${c.um(['comeu', 'comprou', 'comeu', 'preparou', 'gosta de'])} ${c.nome(c.r() < 0.6 ? 'prato' : 'fruta')[0]}`],
    [3, c => `${np(c.nome('gente'))} ${c.um(['bebeu', 'bebeu', 'preparou', 'pediu'])} ${c.nome('bebida')[0]}`],
    [3, c => `${np(c.nome('gente'))} comprou ${c.nome(c.r() < 0.5 ? 'prato' : 'fruta')[0]} ${c.um(['na feira', 'no mercado', 'na padaria'])}`],
    [2, c => { const b = dono(c, VOZ); return `${np(b)} ${VOZ[b[0]]}${c.r() < 0.4 ? ' ' + c.um(['muito', 'na rua', 'no quintal', 'na noite']) : ''}`; }],
    [5, c => `${np(quem(c))} viu ${np(c.r() < 0.6 ? fauna(c) : c.nome('gente'))}${c.r() < 0.5 ? ' ' + em(c.nome('lugar')) : ''}`],
    [2, c => `${np(c.nome('bicho'))} ${c.um(['seguiu', 'assustou', 'viu', 'perseguiu'])} ${np(c.nome('bicho'))}`],
    [4, c => `${np(c.nome('gente'))} sentou ${c.um(['no banco da praça', 'no banco do parque', 'no banco do jardim', 'na cadeira da cozinha', 'no sofá da sala', 'na grama do parque'])}`],
    [4, c => `${np(c.nome('gente'))} ${c.um(['depositou', 'guardou', 'sacou'])} dinheiro no banco`],
    [6, c => `${np(c.nome('gente'))} ${c.um(['foi', 'foi', 'voltou', 'viajou'])} para ${np(c.nome(c.r() < 0.9 ? 'lugar' : 'agua'))}`],
    [2, c => `${np(c.nome('gente'))} ${c.um(['entrou', 'trabalhou', 'chegou', 'brincou', 'correu', 'andou'])} ${em(c.nome('lugar'))}`],
    [9, c => { const o = c.um(OFICIO), f = FEM.has(o[0]) || (o[1] && c.r() < 0.5), w = f ? o[1] || o[0] : o[0]; return `${f ? 'a' : 'o'} ${w} ${c.um(o[2].split('|'))} ${c.um(o[3].split('|'))}`; }],
    [4, c => `${np(c.nome('gente'))} ${c.um(['leu', 'leu', 'escreveu', 'comprou'])} ${np(c.nome('leitura'))}${c.r() < 0.3 ? ' ' + c.um(['na biblioteca', 'na escola', 'na cama']) : ''}`],
    [4, c => { const r = c.nome('roupa'); return `${np(c.nome('gente'))} ${c.um(['vestiu', 'vestiu', 'comprou', 'lavou'])} ${np(r)} ${com(r, c.um(ADJ.cor))}`; }],
    [3, c => `${np(c.nome('gente'))} tocou ${c.nome('som')[0]}${c.r() < 0.4 ? ' ' + c.um(['na festa', 'na escola', 'no teatro']) : ''}`],
    [3, c => { const v = c.nome('veiculo'); return `${np(c.nome('gente'))} ${/^(trem|ônibus|metrô|táxi|avião|navio|barco|foguete)$/.test(v[0]) ? c.um(['esperou', 'pegou']) : c.um(['dirigiu', 'lavou', 'consertou'])} ${np(v)}`; }],
    [4, c => `${np(c.nome('gente'))} ${c.um(['perdeu', 'achou', 'ganhou', 'comprou', 'guardou', 'quebrou'])} ${np(c.nome('coisa'))}${c.r() < 0.3 ? ' ' + em(c.nome('lugar')) : ''}`],
    [1, c => `${np(c.nome('gente'))} abriu ${c.um(['a porta', 'a janela', 'a caixa', 'o presente'])}`],
    [1, c => `${np(c.nome('gente'))} fechou ${c.um(['a porta', 'a janela', 'a caixa', 'o livro'])}`],
    [3, c => `${np(c.nome(c.r() < 0.5 ? 'gente' : 'bicho'))} dormiu ${c.r() < 0.7 ? em(c.nome('movel')) : c.um(['muito', 'cedo', 'tarde'])}`],
    [2, c => `${np(c.nome('bicho'))} ${c.um(['correu', 'correu', 'pulou', 'fugiu'])} ${em(c.nome('lugar'))}`],
    [2, c => `${np(c.nome('voador'))} voou ${c.um(['no céu', 'no céu', 'na floresta', 'no jardim'])}`],
    [2, c => `${np(c.nome(c.r() < 0.75 ? 'nadador' : 'gente'))} nadou ${em(c.nome('agua'))}`],
    [3, c => { const b = fauna(c); return `${np(b)} é ${com(b, c.um(c.r() < 0.4 ? ADJ.pelo : ADJ.jeito))}`; }],
    [4, c => { const b = quem(c); return `${np(b)} está ${com(b, c.um(ADJ.estado))}`; }],
    [2, c => { const b = c.nome(c.r() < 0.7 ? 'prato' : 'fruta'); return `${np(b)} está ${com(b, c.um(ADJ.gosto))}`; }],
    [2, c => { const b = c.nome(c.r() < 0.5 ? 'coisa' : 'veiculo'); return `${np(b)} é ${com(b, c.um(ADJ.novo))}`; }],
    [4, c => { const p = c.um(PLURAL), n = c.um(NUM); return `${np(c.nome('gente'))} ${/bolas|livros|maçãs|bananas|bonecas/.test(p[0]) ? c.um(['comprou', 'tem']) : 'tem'} ${com(p, n)} ${p[0]}`; }],
    [2, c => { const b = fauna(c); return `${np(c.nome('gente'))} tem ${UM[b[1]]} ${b[0]}`; }],
    [3, c => `${np(c.nome('gente'))} ${c.um(['abraçou', 'chamou', 'ajudou', 'encontrou', 'visitou', 'beijou'])} ${np(c.nome('gente'))}`],
    [2, c => `${np(c.nome('gente'))} ${c.um(['machucou', 'lavou', 'mexeu'])} ${np(c.nome('corpo'))}`],
    [5, c => c.um(NATUREZA)],
    [4, c => `${c.um(['hoje', 'ontem'])} ${np(c.nome('gente'))} ${c.um(['foi para a escola', 'foi para a praia', 'comeu pizza', 'comeu bolo', 'dormiu cedo', 'acordou tarde', 'acordou cedo', 'brincou no parque', 'trabalhou muito'])}`],
    [2, c => `${np(c.nome('gente'))} ${c.um(['não gosta de', 'não comeu', 'quer', 'não quer'])} ${c.nome(c.r() < 0.6 ? 'prato' : 'fruta')[0]}`],
    [2, c => `${np(c.nome('gente'))} mora ${c.um(['na cidade', 'na fazenda', 'na praia', 'na montanha', 'no sítio'])} com ${np(c.nome('gente'))}`],
    [2, c => `${np(c.nome('gente'))} e ${np(c.nome('gente'))} ${c.um(['dançaram', 'brincaram', 'cantaram', 'correram', 'conversaram'])} ${c.um(['na festa', 'no parque', 'na escola', 'na praça'])}`],
    [2, c => `${c.um(['ele', 'ela', 'você', 'eu'])} ${c.um(['gosta de', 'viu', 'quer'])} ${c.nome('prato')[0]}`],
  ];

  const N_FRASES = 4000;
  function build(n = N_FRASES, seed = 11) {
    const r = E.mulberry32(seed), uso = new Map(), vez = new Map(), genero = {}; Object.values(NOMES).forEach(g => g.forEach(([w, x]) => { genero[w] = x; }));
    // parte dos sorteios segue a ordem do grupo (os primeiros aparecem mais); o resto pega quem apareceu menos, para nenhuma palavra ficar sem frases
    const c = { r, genero: w => genero[w],
      um: a => { let b = a[Math.floor(r() * a.length)]; if (r() < 0.5) { let m = Infinity; a.forEach(x => { const u = vez.get(x) || 0; if (u < m) { m = u; b = x; } }); } vez.set(b, (vez.get(b) || 0) + 1); return b; },
      menos: (a, nome, frac) => { if (r() < frac) return a[Math.floor(a.length * r() ** 2.2)]; let b = a[0], m = Infinity; a.forEach(x => { const u = uso.get(nome(x)) || 0; if (u < m) { m = u; b = x; } }); return b; },
      nome: g => c.menos(NOMES[g], x => x[0], 0.62) };
    const tot = MOLDES.reduce((s, m) => s + m[0], 0), out = [];
    const nova = () => { let u = r() * tot, i = 0; while ((u -= MOLDES[i][0]) > 0) i++; return MOLDES[i][1](c); }, rara = s => Math.min(...s.split(' ').map(w => uso.get(w) || 0));
    // as frases da vitrine voltam de tempos em tempos, como um texto muito citado na internet
    for (let k = 0; k < n; k++) {
      let s; if (k % 8 === 0) s = VITRINE[(k / 8) % VITRINE.length]; else if (r() < 0.6) s = nova(); else s = Array.from({ length: 7 }, nova).sort((a, b) => rara(a) - rara(b))[0]; // de sete, fica a que tem a palavra mais rara
      if (s.split(' ').length > 8) { k--; continue; } s.split(' ').forEach(w => uso.set(w, (uso.get(w) || 0) + 1)); out.push(s + ' .');
    }
    return { frases: out, uso };
  }
  // o vocabulário por tema, para o painel “palavras que o modelo conhece”; o que sobrar vai para “ações, ligações e outras”
  const juntos = (...ks) => [...new Set(ks.flatMap(k => NOMES[k].map(n => n[0])))];
  const TEMAS = [['bichos', juntos('bicho', 'voador', 'nadador')], ['gente', juntos('gente')], ['profissões', OFICIO.flatMap(o => [o[0], o[1]]).filter(Boolean)], ['comida e bebida', juntos('prato', 'fruta', 'bebida').concat('ração', 'capim', 'osso', 'folha', 'semente', 'mosca', 'mel', 'açúcar', 'fruta')], ['lugares', juntos('lugar', 'agua').concat('banco', 'céu')],
    ['coisas', juntos('coisa', 'leitura', 'movel', 'som').concat('dinheiro')], ['transporte', juntos('veiculo')], ['roupas', juntos('roupa')], ['corpo', juntos('corpo')], ['como é, como está', [...new Set(Object.values(ADJ).flat(2))]], ['números e plurais', NUM.flat().concat(PLURAL.map(p => p[0]))]];
  return { TEMAS, G, NOMES, ADJ, VITRINE, MOLDES, build, N_FRASES };
});
