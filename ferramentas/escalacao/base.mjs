// Escalação-base 2027 de cada clube (titular e reserva por posição).
// Fontes: prováveis do ge para as rodadas 37 e 38 do Brasileirão 2026 (republicadas pelo Jornal Opinião),
// Trivela (Palmeiras, Intercontinental), CNN Brasil (Vila Nova, playoff), Gazeta Esportiva e prévias da
// Série B (Fortaleza, Juventude, Novorizontino). Elenco: Wikipédia (ferramentas/jogo/squads.json).
// Reforços confirmados entram no time; quem saiu em definitivo sai do elenco.
// Linhas da defesa para o ataque, na ordem da imprensa (lado direito primeiro).
export const BASE = {
  cap: { f: '3-5-2', src: 'ge, rodadas 37 e 38', l: [
    [['Mycael', 'Santos']],
    [['Aguirre', 'Arthur Dias'], ['Dantas', 'Léo Pelé'], ['Esquivel', 'Carlos Terán']],
    [['Benavídez', 'Léo Derik'], ['Luiz Gustavo', 'Felipinho'], ['Jadson', 'Portilla'], ['João Cruz', 'Zapelli'], ['Mendoza', 'Alejandro García']],
    [['Leozinho', 'Viveros'], ['Vargas', 'Renan Peixoto']]] },
  cam: { f: '4-3-3', src: 'ge, rodadas 37 e 38', l: [
    [['Everson', 'Gabriel Delfim']],
    [['Natanael', 'Preciado'], ['Ruan Tressoldi', 'Lyanco'], ['Vitão', 'Léo Duarte'], ['Renan Lodi', '']],
    [['Alan Franco', 'Alexsander'], ['Castaño', 'Cissé'], ['Fred', 'Gustavo Scarpa']],
    [['Bernard', 'Igor Gomes'], ['Thiago Borbas', 'Cassierra'], ['Cuello', 'Dudu']]] },
  bah: { f: '4-3-3', src: 'ge, rodadas 37 e 38', l: [
    [['Ronaldo', 'Léo Vieira']],
    [['Román Gómez', 'Marcos Victor'], ['David Duarte', 'Luiz Gustavo'], ['Kanu', 'Marco Moreno'], ['Luciano Juba', '']],
    [['Acevedo', 'Caio Alexandre'], ['Jean Lucas', 'Erick'], ['Rodrigo Nestor', 'Everton Ribeiro']],
    [['Kike Olivera', 'Ademir'], ['Alejo Véliz', 'Willian José'], ['Erick Pulga', 'Michel Araújo']]] },
  rbb: { f: '4-3-3', src: 'ge, rodadas 37 e 38', l: [
    [['Tiago Volpi', 'Cleiton']],
    [['Ryan Augusto', "Agustín Sant'Anna"], ['Gustavo Marques', 'Eduardo Santos'], ['Alix Vinícius', 'Guzmán Rodríguez'], ['Juninho Capixaba', 'Vanderlan']],
    [['Fabinho', 'Matheus Fernandes'], ['Eric Ramires', 'Gustavinho'], ['Wallace Yan', 'Rodriguinho']],
    [['Lucas Barbosa', 'Vinicius Pereira'], ['Isidro Pitta', 'Eduardo Sasha'], ['Fernando', 'Henry Mosquera']]] },
  cor: { f: '4-3-3', src: 'ge, rodadas 37 e 38', l: [
    [['Hugo Souza', 'Felipe Longo']],
    [['Matheuzinho', 'Pedro Milans'], ['André Ramalho', 'João Pedro'], ['Gustavo Henrique', 'Gabriel Paulista'], ['Hugo', 'Fabrizio Angileri']],
    [['Breno Bidon', 'Charles'], ['André', 'Raniele'], ['Rodrigo Garro', 'Vitinho']],
    [['Kaio César', 'Dieguinho'], ['Yuri Alberto', 'Memphis Depay'], ['Matheus Bidu', 'André Carrillo']]] },
  cfc: { f: '4-4-2', src: 'ge, rodadas 37 e 38', l: [
    [['Pedro Morisco', 'Pedro Rangel']],
    [['Tinga', 'Fabricio Bustos'], ['Jacy', 'Maicon'], ['Tiago Cóser', 'Rodrigo Moledo'], ['Bruno Melo', 'Felipe Jonatan']],
    [['Sebastián Gómez', 'Alejandro Ararat'], ['Thiago Santos', 'Richard'], ['Nicolás Fonseca', 'Vini Paulista'], ['Josué', 'Gustavo']],
    [['Pedro Rocha', 'Lavega'], ['Breno Lopes', 'Lucas Ronier']]] },
  cru: { f: '4-4-2', src: 'ge, rodadas 37 e 38', l: [
    [['Otávio', 'Cássio']],
    [['Kauã Moraes', 'William'], ['Fabrício Bruno', 'João Marcelo'], ['Jonathan Jesus', 'Lucas Villalba'], ['Gabriel Rojas', 'Matías Viña']],
    [['Zé Lucas', 'Lucas Romero'], ['Matheus Henrique', 'Lucas Silva'], ['Gerson', 'Rhuan Gabriel'], ['Matheus Pereira', 'Rodriguinho']],
    [['Arroyo', 'Bruno Rodrigues'], ['Kaio Jorge', 'Wanderson']]] },
  fla: { f: '4-3-3', src: 'ge, rodadas 37 e 38', l: [
    [['Rossi', 'Andrew']],
    [['Varela', 'Emerson Royal'], ['Léo Ortiz', 'Danilo'], ['Léo Pereira', 'Vitão'], ['Ayrton Lucas', 'Alex Sandro']],
    [['Pulgar', 'Saúl'], ['Jorginho', 'De la Cruz'], ['Arrascaeta', 'Lucas Paquetá']],
    [['Carrascal', 'Valencia'], ['Pedro', 'Bruno Henrique'], ['Samuel Lino', 'Luiz Araújo']]] },
  flu: { f: '4-3-3', src: 'ge, rodada 38, e prováveis da rodada 37', l: [
    [['Fábio', 'Vitor Eudes']],
    [['Samuel Xavier', 'Guga'], ['Thiago Silva', 'Jemmes'], ['Ignácio', 'Freytes'], ['Renê', 'Guilherme Arana']],
    [['Martinelli', 'Ruan Sales'], ['Hércules', 'Nonato'], ['Lucho Acosta', 'Savarino']],
    [['Canobbio', 'Soteldo'], ['Rodrigo Castillo', 'John Kennedy'], ['Hulk', 'Kevin Serna']]] },
  for: { f: '4-3-3', src: 'Gazeta Esportiva, última rodada da Série B', l: [
    [['João Ricardo', 'Magrão']],
    [['Mailton', 'Hueglo Neris'], ['Bastos', 'Luan Freitas'], ['Lucas Gazal', 'Tomás Cardona'], ['Mucuri', 'Kaio Henrique']],
    [['Rodrigo', 'Pierre'], ['Lucas Sasha', 'Lucas Emanoel'], ['Rodriguinho', 'Pablo Roberto']],
    [['Vitinho', 'Allanzinho'], ['Paulo Baya', 'Pedro Henrique'], ['Cantillo', 'Lucas Crispim']]] },
  gre: { f: '4-3-3', src: 'ge, rodadas 37 e 38', l: [
    [['Weverton', 'Gabriel Grando']],
    [['João Pedro', 'Marcos Rocha'], ['Gustavo Martins', 'Balbuena'], ['Kannemann', 'Wallace'], ['Marlon', 'Caio Paulista']],
    [['Noriega', 'Nardoni'], ['Dodi', 'Danilo Barbosa'], ['Villasanti', 'Krovinović']],
    [['Pavon', 'Tetê'], ['Braithwaite', 'Matheus Nascimento'], ['Amuzu', 'Enamorado']]] },
  juv: { f: '3-4-3', src: 'Gazeta Esportiva, última rodada da Série B', l: [
    [['Jandrei', 'Ruan Carneiro']],
    [['Rodrigo Sam', 'Titi'], ['Gabriel Pinheiro', 'Bernardo'], ['Messias', 'Luiz Eduardo']],
    [['Aderlan', 'Raí Ramos'], ['Raí', 'Luis Mandaca'], ['Gabriel Pires', 'Davi Góes'], ['Diogo Barbosa', 'Alan Ruschel']],
    [['Marcos Paulo', 'Manuel Castro'], ['Alisson Safira', 'Alan Kardec'], ['Fábio Lima', 'Allanzinho']]] },
  mir: { f: '4-3-3', src: 'ge, rodadas 37 e 38', l: [
    [['Walter', 'Alex Muralha']],
    [['Igor Formiga', 'Daniel Borges'], ['Lucas Oliveira', 'Willian Machado'], ['João Victor', 'Elias'], ['Reinaldo', 'Victor Luis']],
    [['Neto Moura', 'José Aldo'], ['Denilson', 'Wallisson'], ['Carlos Eduardo', 'Shaylon']],
    [['Edson Carioca', 'Negueba'], ['Zé Roberto', 'Fernandinho'], ['Alesson', 'Bruno Santos']]] },
  nov: { f: '4-3-3', src: 'prévias da última rodada da Série B', l: [
    [['Jordi', 'César']],
    [['Madson', 'Jhilmar Lora'], ['Carlinhos', 'Eduardo Brock'], ['Patrick', 'Renato Palm'], ['Sander', 'Alexis Alvariño']],
    [['Luís Oyama', 'Léo Naldi'], ['Matheus Bianqui', 'Marlon'], ['Rômulo', 'Juninho']],
    [['Robson', 'Ronald Barcellos'], ['Carlão', 'Vinícius Paiva'], ['Reidiney', 'Christian Ortiz']]] },
  pal: { f: '3-4-3', src: 'Trivela, provável para a Intercontinental', l: [
    [['Carlos Miguel', 'Marcelo Lomba']],
    [['Murilo', 'Bruno Fuchs'], ['Gustavo Gómez', 'Benedetti'], ['Alexander Barboza', 'Koné']],
    [['Giay', 'Khellven'], ['Marlon Freitas', 'Emiliano Martínez'], ['Lucas Evangelista', 'Raphael Veiga'], ['Arthur', 'Piquerez']],
    [['Jhon Arias', 'Felipe Anderson'], ['Flaco López', 'Vitor Roque'], ['Ramón Sosa', 'Paulinho']]] },
  san: { f: '4-2-3-1', src: 'ge, rodadas 37 e 38', l: [
    [['Diógenes', 'Gabriel Brazão']],
    [['Rodinei', 'Igor Vinícius'], ['Lucas Veríssimo', 'Rafael Gonzaga'], ['Willian Arão', 'João Ananias'], ['Escobar', 'Luan Peres']],
    [['Gustavo Henrique', 'João Schmidt'], ['Arthur', 'Christian Oliva']],
    [['Gabriel Bontempo', 'Rollheiser'], ['Neymar', 'Philippe Coutinho'], ['Everton Cebolinha', 'Barreal']],
    [['Gabigol', 'Rony']]] },
  sao: { f: '4-4-2', src: 'ge e Gazeta Esportiva, rodadas 37 e 38', l: [
    [['Rafael', 'Carlos Coronel']],
    [['Pedro Lima', 'Lucas Ramon'], ['Arboleda', 'Sabino'], ['Osorio', 'Isac'], ['Iago', 'Enzo Díaz']],
    [['Lucas Moura', 'Ferreira'], ['Pablo Maia', 'Marcos Antônio'], ['Bobadilla', 'Djhordney'], ['Artur', 'Lucca']],
    [['Luciano', 'André Silva'], ['Calleri', 'Ryan Francisco']]] },
  vas: { f: '4-3-3', src: 'ge, rodadas 37 e 38, e reforços confirmados', l: [
    [['Léo Jardim', 'Daniel Fuzato']],
    [['Paulo Henrique', 'Puma Rodríguez'], ['Gabriel Pereira', 'Lucas Freitas'], ['Robert Renan', 'Saldivia'], ['Cuiabano', 'Lucas Piton']],
    [['Sosa', 'Tchê Tchê'], ['Thiago Mendes', 'Cauan Barros'], ['Lescano', 'Jair']],
    [['Hinestroza', 'Andrés Gómez'], ['Carlos Vinícius', 'Bruno Duarte'], ['Colidio', 'Nuno Moreira']]] },
  vno: { f: '4-3-3', src: 'CNN Brasil, playoff de acesso', l: [
    [['Helton Leite', 'Dalberson']],
    [['Igor Cariús', 'Hayner'], ['Tiago Pagnussat', 'Jonathan Costa'], ['Douglas Mendes', 'Higor Luiz'], ['Willian Formiga', 'Breno Bora']],
    [['Dudu', 'Willian Maranhão'], ['João Vieira', 'Higor Meritão'], ['Marquinhos Gabriel', 'Dodô']],
    [['Everton Galdino', 'Dellatorre'], ['Lincoln', 'André Luis'], ['Janderson', 'Emerson Urso']]] },
  vit: { f: '4-3-3', src: 'ge, rodadas 37 e 38', l: [
    [['Lucas Arcanjo', 'Yuri Sena']],
    [['Mateus Silva', 'Edu'], ['Cacá', 'Camutanga'], ['Brítez', 'Luan Cândido'], ['Ramon', 'Jamerson']],
    [['Baralhas', 'Caíque'], ['Emmanuel Martínez', 'Zé Vitor'], ['Matheuzinho', 'Pochettino']],
    [['Erick', 'Marinho'], ['Diego Tarzia', 'Osvaldo'], ['Renê', 'Renato Kayzer']]] },
};
// Saídas confirmadas (somem do elenco do clube de origem)
export const OUT = { gre: ['Carlos Vinícius'], bah: ['Léo'] };
