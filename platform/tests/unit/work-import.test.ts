import { describe, it, expect } from 'vitest';
import { readCv, readOffer } from '@/ui/work/imports';

describe('Private imports', () => {
  it('reads ES and EN sections and avoids contact, references, names and dates of birth', () => {
    expect(readCv('Ana\nCargo: Diseño\nSobre mí\nDiseño de producto\nana@example.com\n+505 8888 8888\nHabilidades\nFigma\nIllustrator\nReferencias\nPersona Dos'))
      .toEqual({headline:'Diseño',about:'Diseño de producto',skills:'Figma, Illustrator'});
    expect(readCv('Job title: Engineer\nSummary: Frontend\nDate of birth 10/01/1990\nSkills: TypeScript'))
      .toEqual({headline:'Engineer',about:'Frontend',skills:'TypeScript'});
  });
  it('only accepts matching, descriptive, valid fields from the authorized source', () => {
    const offer = { kind:'job',title:'Diseñadora',field:'design',employment:'part_time',payText:'USD 8 por hora',
      description:'Diseñar campañas y material gráfico para empresas locales.',requirements:'',placeMode:'remote' };
    expect(readOffer(JSON.stringify(offer),'job')).toMatchObject({field:'design'});
    for (const delta of [{noFeePromise:true},{employerUserId:'owned'},{whatsapp:'123'},{payText:''},{employment:'freelance'}])
      expect(() => readOffer(JSON.stringify({...offer,...delta}),'job')).toThrow();
    expect(() => readOffer(JSON.stringify(offer),'project')).toThrow();
  });
});
