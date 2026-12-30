import { EMPLOYMENT_TYPES, WORK_FIELDS, PLACE_MODES } from '@/config/work';
import { WORK_RULES as rules } from '@/config/business-rules';

/** Suggest only facts copied from the document. Don't guess a job from a person's name or infer age from dates. */
export function readCv(text: string) {
  const result = { headline: '', about: '', skills: '' };
  let section: keyof typeof result | '' = '';
  const lines = text.slice(0, 60000).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  for (const line of lines) {
    const [head, ...parts] = line.split(/[:：]/);
    const key = head!.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    let data = line;
    if (/^(perfil( profesional)?|resumen( profesional)?|sobre mi|acerca de mi|objetivo( profesional)?|summary|profile|about me|professional summary|experiencia( laboral)?|work experience)$/.test(key)) section = 'about';
    else if (/^(habilidades( tecnicas)?|competencias|conocimientos|aptitudes|(technical )?skills)$/.test(key)) section = 'skills';
    else if (/^(puesto( deseado)?|cargo|profesion|titular|job title|role|headline)$/.test(key)) section = 'headline';
    else if (/^(educacion|estudios|formacion|idiomas|datos personales|contacto?|referencias|references|education|languages|certificaciones|certifications)\b/.test(key)) { section = ''; continue; }
    else if (!section) continue;
    else data = '';
    const value = (data ? parts.join(':') : line).replace(/^[•*\-]\s*/, '').trim();
    if (!value || /@|https?:|www\.|(?:\d[\s().+-]*){7,}|c[eé]dula|pasaporte|passport|direcci[oó]n|address|nacimiento|birth/i.test(value)) continue;
    const separator = section === 'skills' ? ', ' : '\n';
    result[section] = [result[section], value].filter(Boolean).join(separator);
    if (section === 'headline') section = '';
  }
  return { headline: result.headline.slice(0,rules.headlineMaxLength), about: result.about.slice(0,rules.aboutMaxLength), skills: result.skills.slice(0,rules.skillsMaxLength) };
}

export const blankOffer = { kind:'job', title:'', field:'', employment:'', payText:'', description:'', requirements:'', placeMode:'' };

/** Authorized source feeds may only fill descriptive fields. No ownership, consent, cost, contact, destination or id from files. */
export function readOffer(raw: string, kind: string) {
  const data = JSON.parse(raw);
  if (!data || Array.isArray(data) || data.kind !== kind || Object.keys(data).some(k => !Object.hasOwn(blankOffer,k))) throw Error();
  for (const key of Object.keys(blankOffer)) if (typeof data[key] !== 'string') throw Error();
  if (!WORK_FIELDS.includes(data.field) || !PLACE_MODES.includes(data.placeMode) || !EMPLOYMENT_TYPES.includes(data.employment) ||
      (data.employment === 'freelance') !== (kind === 'project')) throw Error();
  const limits = [[data.title,rules.titleMinLength,rules.titleMaxLength], [data.description,rules.descriptionMinLength,rules.descriptionMaxLength],
    [data.requirements,0,rules.requirementsMaxLength], [data.payText,rules.payMinLength,rules.payMaxLength]] as const;
  if (limits.some(([text,min,max]) => text.trim().length < min || text.length > max)) throw Error();
  const { kind: _kind, ...offer } = data as typeof blankOffer;
  return offer;
}
