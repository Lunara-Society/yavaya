import type { ImageSourcePropType } from 'react-native';
import type { Topic } from '../words/aid';

/** One moment of each guide, for the list: made by tools/scene-check/aid-tiles.mjs from the same two people. */
export const PICTURES: Record<Topic, ImageSourcePropType> = {
  respira: require('../../assets/auxilios/respira.webp'),
  ahoga: require('../../assets/auxilios/ahoga.webp'),
  sangra: require('../../assets/auxilios/sangra.webp'),
  pecho: require('../../assets/auxilios/pecho.webp'),
  derrame: require('../../assets/auxilios/derrame.webp'),
  convulsion: require('../../assets/auxilios/convulsion.webp'),
  desmayo: require('../../assets/auxilios/desmayo.webp'),
  parto: require('../../assets/auxilios/parto.webp'),
  alergia: require('../../assets/auxilios/alergia.webp'),
  azucar: require('../../assets/auxilios/azucar.webp'),
  golpe: require('../../assets/auxilios/golpe.webp'),
  quema: require('../../assets/auxilios/quema.webp'),
  corriente: require('../../assets/auxilios/corriente.webp'),
  agua: require('../../assets/auxilios/agua.webp'),
  veneno: require('../../assets/auxilios/veneno.webp'),
  culebra: require('../../assets/auxilios/culebra.webp'),
  alacran: require('../../assets/auxilios/alacran.webp'),
  perro: require('../../assets/auxilios/perro.webp'),
  dengue: require('../../assets/auxilios/dengue.webp'),
  suero: require('../../assets/auxilios/suero.webp'),
  calor: require('../../assets/auxilios/calor.webp'),
};
