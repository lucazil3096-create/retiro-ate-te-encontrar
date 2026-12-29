// Compila o módulo de inscrições a partir da versão base e das alterações da loja.
// O arquivo base fica intacto. Interrompe a compilação se o código esperado mudar.
import {readFileSync,writeFileSync} from 'node:fs';
const base=readFileSync('src/sistema.js','utf8').split('\n');
const edits=JSON.parse(readFileSync('camisetas.json','utf8'));
for(const [line,oldCode,newCode] of edits.reverse()){
  const size=oldCode.split('\n').length-1;
  if(base.slice(line,line+size).join('\n')!==oldCode.replace(/\n$/,''))throw Error('Revise a integração de camisetas na linha '+(line+1));
  base.splice(line,size,...newCode.split('\n').slice(0,-1));
}
writeFileSync('src/inscricoes.js',base.join('\n'));
