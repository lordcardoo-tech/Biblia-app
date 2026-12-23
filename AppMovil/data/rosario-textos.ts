/**
 * Textos del rezo del Santo Rosario en español y latín, separados del generador de pasos
 * para poder ofrecer el rezo en varios idiomas. Puerto de `ui/oracion/RosarioTextos.kt`,
 * `TextosRosarioEs.kt`, `TextosRosarioLa.kt` y `RosarioIdioma.kt` de la app Android.
 *
 * Los ids y el orden de los pasos no dependen del idioma: cambiar de idioma no reinicia
 * el rezo, solo cambia los textos.
 *
 * Desvíos respecto de la versión anterior de la RN (los mismos del port Android):
 * - Las letanías lauretanas repetían cuatro invocaciones seguidas (Salud de los enfermos,
 *   Refugio de los pecadores, Consuelo de los migrantes y Consoladora de los afligidos):
 *   era una copia accidental y se dejó una sola vez.
 * - El carácter `十` (diez CJK usado como cruz) se reemplazó por `✝`, el glifo que ya usa
 *   la app (y que evita depender de las fuentes CJK del dispositivo).
 * - Ordinales correctos de misterio: "1er" → "1.º".
 *
 * La interfaz de la app sigue siempre en español; solo cambian las oraciones, los títulos
 * de paso y los nombres de los misterios. Los textos latinos se escribieron desde las
 * oraciones tradicionales de dominio público y quedan pendientes de revisión litúrgica.
 */

/** Un paso del rezo guiado (rosario o coronilla). Espeja el `RosarioStep` de la app Android. */
export interface Step {
  id: string;
  title: string;
  text: string;
  subtitle?: string;
  /** Decena a la que pertenece el paso (0..4); pinta las cuentas. */
  mysteryIndex?: number;
  /** Número de avemaría dentro de la decena (1..10). */
  hailMaryIndex?: number;
}

/** Serie de misterios que corresponde rezar (la selección manual vive en `rosario-steps`). */
export type SerieMisterios = "gozosos" | "luminosos" | "dolorosos" | "gloriosos";

/** Idioma del rezo del rosario: `es` español, `la` latín (clave guardada en AsyncStorage). */
export type IdiomaRosario = "es" | "la";

export const IDIOMAS_ROSARIO: { clave: IdiomaRosario; etiqueta: string }[] = [
  { clave: "es", etiqueta: "Español" },
  { clave: "la", etiqueta: "Latín" },
];

/** Cae en español ante un valor desconocido (preferencia vieja o idioma ya inexistente). */
export function idiomaDesdeClave(clave: string | null | undefined): IdiomaRosario {
  return clave === "la" ? "la" : "es";
}

/**
 * Nombre de una serie de misterios en el idioma del rezo. `titulo` se usa en el título del
 * paso ("1.º Misterio Gozosos" / "Mysterium I Gaudiosum") y `colectivo` en el subtítulo
 * ("Misterio 1 de 5 · Gozosos" / "Mysterium 1 ex 5 · Gaudiosa").
 */
export interface NombreSerie {
  titulo: string;
  colectivo: string;
}

/**
 * Todos los textos variables del rezo del rosario. Las plantillas se aplican con funciones:
 * `tituloMisterio` (ordinal y nombre de la serie), `subtituloMisterio` (número 1–5 y nombre
 * colectivo) y `tituloAvemaria` (número 1–10).
 */
export interface TextosRosario {
  // Títulos de los pasos
  tituloSenal: string;
  tituloContricion: string;
  tituloPadrenuestro: string;
  tituloGloria: string;
  tituloOhJesus: string;
  tituloMariaMadre: string;
  tituloLetanias: string;
  tituloOracionFinal: string;
  tituloSalve: string;
  tituloJaculatoria: string;
  tituloAvemariaFinal: string;
  tituloCompletado: string;

  // Plantillas de los pasos que se numeran
  ordinales: string[];
  tituloMisterio: (indice: number, serie: SerieMisterios) => string;
  subtituloMisterio: (indice: number, serie: SerieMisterios) => string;
  tituloAvemaria: (numero: number) => string;
  intencionesDelSantoPadre: string;

  // Series de misterios y sus cinco decenas
  nombresSeries: Record<SerieMisterios, NombreSerie>;
  misterios: Record<SerieMisterios, string[]>;

  // Oraciones
  senal: string;
  contricion: string;
  padrenuestro: string;
  avemaria: string;
  gloria: string;
  ohJesus: string;
  mariaMadre: string;
  letanias: string;
  oracionFinal: string;
  padrenuestroPapa: string;
  avemariaFinal: string;
  gloriaFinal: string;
  salve: string;
  jaculatoria: string;
  completado: string;
}

export function nombreSerie(textos: TextosRosario, serie: SerieMisterios): NombreSerie {
  return textos.nombresSeries[serie];
}

export function misteriosDe(textos: TextosRosario, serie: SerieMisterios): string[] {
  return textos.misterios[serie];
}

export const TEXTOS_ROSARIO_ES: TextosRosario = {
  // Títulos de los pasos
  tituloSenal: "Señal de la Cruz",
  tituloContricion: "Acto de Contrición",
  tituloPadrenuestro: "Padrenuestro",
  tituloGloria: "Gloria",
  tituloOhJesus: "Oh Jesús Mío",
  tituloMariaMadre: "María, Madre de Gracia",
  tituloLetanias: "Letanías de la Santísima Virgen",
  tituloOracionFinal: "Oración Final",
  tituloSalve: "Salve",
  tituloJaculatoria: "Jaculatoria Final",
  tituloAvemariaFinal: "Avemaría",
  tituloCompletado: "Rosario completado",

  // Plantillas de los pasos que se numeran
  ordinales: ["1.º", "2.º", "3.º", "4.º", "5.º"],
  tituloMisterio: (indice, serie) =>
    `${TEXTOS_ROSARIO_ES.ordinales[indice]} Misterio ${TEXTOS_ROSARIO_ES.nombresSeries[serie].titulo}`,
  subtituloMisterio: (indice, serie) =>
    `Misterio ${indice + 1} de 5 · ${TEXTOS_ROSARIO_ES.nombresSeries[serie].colectivo}`,
  tituloAvemaria: (numero) => `${numero}ª Avemaría`,
  intencionesDelSantoPadre: "Por las intenciones del Santo Padre",

  // Series de misterios y sus cinco decenas
  nombresSeries: {
    gozosos: { titulo: "Gozosos", colectivo: "Gozosos" },
    luminosos: { titulo: "Luminosos", colectivo: "Luminosos" },
    dolorosos: { titulo: "Dolorosos", colectivo: "Dolorosos" },
    gloriosos: { titulo: "Gloriosos", colectivo: "Gloriosos" },
  },
  misterios: {
    gozosos: [
      "La Encarnación del Hijo de Dios",
      "La Visitación de Nuestra Señora a su prima Santa Isabel",
      "El Nacimiento del Hijo de Dios",
      "La Presentación de Jesús en el templo",
      "El Niño Jesús perdido y hallado en el templo",
    ],
    luminosos: [
      "El Bautismo de Jesús en el Jordán",
      "La autorrevelación de Jesús en las bodas de Caná",
      "El anuncio del Reino de Dios invitando a la conversión",
      "La Transfiguración",
      "La Institución de la Eucaristía",
    ],
    dolorosos: [
      "La Oración de Jesús en el huerto",
      "La Flagelación del Señor",
      "La Coronación de espinas",
      "Jesús con la Cruz a cuestas, camino del Calvario",
      "La Crucifixión y Muerte de nuestro Señor",
    ],
    gloriosos: [
      "La Resurrección del Hijo de Dios",
      "La Ascensión del Señor a los Cielos",
      "La Venida del Espíritu Santo sobre los Apóstoles",
      "La Asunción de Nuestra Señora a los Cielos",
      "La Coronación de la Santísima Virgen como Reina de Cielos y Tierra",
    ],
  },

  // Oraciones
  senal: `Por la señal de la Santa Cruz,
de nuestros enemigos,
líbranos Señor Dios Nuestro.

En el nombre del Padre,
del Hijo y del Espíritu Santo.
Amén.`,
  contricion: `Señor mío Jesucristo,
Dios y hombre verdadero,
Creador, Padre y Redentor mío.

Por ser Tú quién eres,
Bondad infinita,
y porque te amo sobre todas las cosas,
me pesa de todo corazón haberte ofendido.

También me pesa que puedes castigarme
con las penas del infierno.

Ayudado de tu divina gracia
propongo firmemente nunca más pecar,
confesarme y cumplir la penitencia
que me fuere impuesta.
Amén.`,
  padrenuestro: `Padre nuestro,
que estás en el cielo,
santificado sea tu Nombre;
venga a nosotros tu reino;
hágase tu voluntad en la tierra
como en el cielo.

Danos hoy nuestro pan de cada día;
perdona nuestras ofensas
como también nosotros perdonamos
a los que nos ofenden;
no nos dejes caer en la tentación
y líbranos del mal.
Amén.`,
  avemaria: `Dios te salve, María,
llena eres de gracia;
el Señor es contigo,
bendita Tú eres entre todas las mujeres
y bendito es el fruto de tu vientre, Jesús.

Santa María, Madre de Dios,
ruega por nosotros, pecadores,
ahora y en la hora de nuestra muerte.
Amén.`,
  gloria: `Gloria al Padre
y al Hijo
y al Espíritu Santo.

Como era en el principio,
ahora y siempre,
por los siglos de los siglos.
Amén.`,
  ohJesus: `Oh Jesús mío, perdónanos.
Líbranos del fuego del infierno,
lleva a todas las almas al cielo,
especialmente a las más necesitadas.`,
  mariaMadre: `María, Madre de gracia,
Madre de misericordia.
Defiéndenos de nuestros enemigos
y ampáranos ahora
y en la hora de nuestra muerte.
Amén.`,
  letanias: `Señor, ten piedad.
Cristo, ten piedad.
Señor, ten piedad.

Dios, Padre celestial,
✝ ten piedad de nosotros.
Dios, Hijo, Redentor del mundo,
✝ ten piedad de nosotros.
Dios, Espíritu Santo,
✝ ten piedad de nosotros.
Santísima Trinidad, un solo Dios,
✝ ten piedad de nosotros.

Santa María,
✝ ruega por nosotros.
Santa Madre de Dios,
✝ ruega por nosotros.
Santa Virgen de las vírgenes,
✝ ruega por nosotros.
Madre de Cristo,
✝ ruega por nosotros.
Madre de la Iglesia,
✝ ruega por nosotros.
Madre de la Misericordia,
✝ ruega por nosotros.
Madre de la divina gracia,
✝ ruega por nosotros.
Madre de la esperanza,
✝ ruega por nosotros.
Madre purísima,
✝ ruega por nosotros.
Madre castísima,
✝ ruega por nosotros.
Madre siempre virgen,
✝ ruega por nosotros.
Madre inmaculada,
✝ ruega por nosotros.
Madre del buen consejo,
✝ ruega por nosotros.
Madre del Creador,
✝ ruega por nosotros.
Madre del Salvador,
✝ ruega por nosotros.
Virgen prudentísima,
✝ ruega por nosotros.
Virgen digna de veneración,
✝ ruega por nosotros.
Virgen digna de alabanza,
✝ ruega por nosotros.
Virgen poderosa,
✝ ruega por nosotros.
Virgen clemente,
✝ ruega por nosotros.
Virgen fiel,
✝ ruega por nosotros.
Espejo de justicia,
✝ ruega por nosotros.
Trono de la sabiduría,
✝ ruega por nosotros.
Causa de nuestra alegría,
✝ ruega por nosotros.
Vaso espiritual,
✝ ruega por nosotros.
Vaso digno de honor,
✝ ruega por nosotros.
Vaso insigne de devoción,
✝ ruega por nosotros.
Rosa mística,
✝ ruega por nosotros.
Torre de David,
✝ ruega por nosotros.
Torre de marfil,
✝ ruega por nosotros.
Casa de oro,
✝ ruega por nosotros.
Arca de la alianza,
✝ ruega por nosotros.
Puerta del cielo,
✝ ruega por nosotros.
Estrella de la mañana,
✝ ruega por nosotros.
Salud de los enfermos,
✝ ruega por nosotros.
Refugio de los pecadores,
✝ ruega por nosotros.
Consuelo de los migrantes,
✝ ruega por nosotros.
Consoladora de los afligidos,
✝ ruega por nosotros.
Perdón de los pecadores,
✝ ruega por nosotros.
Esperanza de los cristianos,
✝ ruega por nosotros.
Reina de los Ángeles,
✝ ruega por nosotros.
Reina de los Patriarcas,
✝ ruega por nosotros.
Reina de los Profetas,
✝ ruega por nosotros.
Reina de los Apóstoles,
✝ ruega por nosotros.
Reina de los Mártires,
✝ ruega por nosotros.
Reina de los Confesores,
✝ ruega por nosotros.
Reina de las Vírgenes,
✝ ruega por nosotros.
Reina de todos los Santos,
✝ ruega por nosotros.
Reina concebida sin pecado original,
✝ ruega por nosotros.
Reina elevada al cielo,
✝ ruega por nosotros.
Reina del Santísimo Rosario,
✝ ruega por nosotros.
Reina de la paz,
✝ ruega por nosotros.

Cordero de Dios, que quitas el pecado del mundo,
✝ perdónanos, Señor.
Cordero de Dios, que quitas el pecado del mundo,
✝ escúchanos, Señor.
Cordero de Dios, que quitas el pecado del mundo,
✝ ten piedad de nosotros.

Ruega por nosotros, Santa Madre de Dios.
Para que seamos dignos de alcanzar
las promesas de Nuestro Señor Jesucristo.
Amén.`,
  oracionFinal: `Te ofrecemos, Señor,
esta oración del Santo Rosario
en honor de tu Santísima Madre,
la Virgen María.

Concédenos,
por la intercesión de ella,
vivir en tu amor
y alcanzar la vida eterna.
Por Jesucristo, nuestro Señor.
Amén.`,
  padrenuestroPapa: `Padre nuestro…

(intenciones del Santo Padre)`,
  avemariaFinal: "Dios te salve, María…",
  gloriaFinal: "Gloria al Padre…",
  salve: `Dios te salve, Reina y Madre de misericordia,
vida, dulzura y esperanza nuestra;
Dios te salve.

A Ti llamamos
los desterrados hijos de Eva;
a Ti suspiramos,
gimiendo y llorando,
en este valle de lágrimas.

Ea, pues, Señora, abogada nuestra,
vuelve a nosotros
esos tus ojos misericordiosos;
y después de este destierro
muéstranos a Jesús,
fruto bendito de tu vientre.

¡Oh clementísima, oh piadosa,
oh dulce Virgen María!

Ruega por nosotros,
Santa Madre de Dios.
Para que seamos dignos
de alcanzar las promesas
de Nuestro Señor Jesucristo.
Amén.`,
  jaculatoria: `Ave María Purísima.
Sin pecado concebida.`,
  completado: `Has completado el Santo Rosario.

Que la Virgen María
te bendiga y te guarde
en este día.`,
};

export const TEXTOS_ROSARIO_LA: TextosRosario = {
  // Títulos de los pasos
  tituloSenal: "Signum Crucis",
  tituloContricion: "Actus Contritionis",
  tituloPadrenuestro: "Pater Noster",
  tituloGloria: "Gloria Patri",
  tituloOhJesus: "Oratio Fatimae",
  tituloMariaMadre: "Maria, Mater Gratiae",
  tituloLetanias: "Litaniae Lauretanae",
  tituloOracionFinal: "Oratio Finalis",
  tituloSalve: "Salve Regina",
  tituloJaculatoria: "Iaculatoria Finalis",
  tituloAvemariaFinal: "Ave Maria",
  tituloCompletado: "Rosarium completum",

  // Plantillas de los pasos que se numeran
  ordinales: ["I", "II", "III", "IV", "V"],
  tituloMisterio: (indice, serie) =>
    `Mysterium ${TEXTOS_ROSARIO_LA.ordinales[indice]} ${TEXTOS_ROSARIO_LA.nombresSeries[serie].titulo}`,
  subtituloMisterio: (indice, serie) =>
    `Mysterium ${indice + 1} ex 5 · ${TEXTOS_ROSARIO_LA.nombresSeries[serie].colectivo}`,
  tituloAvemaria: (numero) => `Ave Maria ${numero}`,
  intencionesDelSantoPadre: "Pro intentionibus Summi Pontificis",

  // Series de misterios y sus cinco decenas
  nombresSeries: {
    gozosos: { titulo: "Gaudiosum", colectivo: "Gaudiosa" },
    luminosos: { titulo: "Luminosum", colectivo: "Luminosa" },
    dolorosos: { titulo: "Dolorosum", colectivo: "Dolorosa" },
    gloriosos: { titulo: "Gloriosum", colectivo: "Gloriosa" },
  },
  misterios: {
    gozosos: [
      "Annuntiatio Filii Dei",
      "Visitatio Beatae Mariae Virginis ad sanctam Elisabeth",
      "Nativitas Filii Dei",
      "Praesentatio Iesu in Templo",
      "Inventio Pueri Iesu in Templo",
    ],
    luminosos: [
      "Baptisma Iesu in Iordane",
      "Revelatio Iesu in nuptiis Canae",
      "Annuntiatio Regni Dei et vocatio ad conversionem",
      "Transfiguratio",
      "Institutio Eucharistiae",
    ],
    dolorosos: [
      "Agonia Iesu in Horto",
      "Flagellatio Domini",
      "Coronatio spinis",
      "Iesus crucem baiulans ad Calvariae locum",
      "Crucifixio et Mors Domini nostri",
    ],
    gloriosos: [
      "Resurrectio Filii Dei",
      "Ascensio Domini in Caelum",
      "Descensus Spiritus Sancti super Apostolos",
      "Assumptio Beatae Mariae Virginis in Caelum",
      "Coronatio Sanctissimae Virginis ut Reginae Caeli et Terrae",
    ],
  },

  // Oraciones
  senal: `Per signum Crucis
de inimicis nostris
libera nos, Deus noster.

In nomine Patris,
et Filii,
et Spiritus Sancti.
Amen.`,
  contricion: `Domine mi Iesu Christe,
Deus et homo verus,
Creator, Pater et Redemptor meus.

Quia tu es qui es,
bonitas infinita,
et quia te super omnia diligo,
ex toto corde dolet mihi te offendisse.

Doleo etiam quod poenas inferni mereri possim.

Adiutus divina gratia tua
firmiter propono numquam amplius peccare,
confiteri et paenitentiam mihi impositam implere.
Amen.`,
  padrenuestro: `Pater noster,
qui es in caelis,
sanctificetur nomen tuum;
adveniat regnum tuum;
fiat voluntas tua,
sicut in caelo et in terra.

Panem nostrum cotidianum da nobis hodie;
et dimitte nobis debita nostra,
sicut et nos dimittimus debitoribus nostris;
et ne nos inducas in tentationem;
sed libera nos a malo.
Amen.`,
  avemaria: `Ave Maria, gratia plena,
Dominus tecum;
benedicta tu in mulieribus,
et benedictus fructus ventris tui, Iesus.

Sancta Maria, Mater Dei,
ora pro nobis peccatoribus
nunc et in hora mortis nostrae.
Amen.`,
  gloria: `Gloria Patri,
et Filio,
et Spiritui Sancto.

Sicut erat in principio,
et nunc, et semper,
et in saecula saeculorum.
Amen.`,
  ohJesus: `O mi Iesu, dimitte nobis debita nostra,
libera nos ab igne inferni,
conduc in caelum omnes animas,
praesertim eas quae misericordiae tuae maxime indigent.`,
  mariaMadre: `Maria, Mater gratiae,
Mater misericordiae,
tu nos ab hoste protege
et mortis hora suscipe.
Amen.`,
  letanias: `Kyrie, eleison.
Christe, eleison.
Kyrie, eleison.

Deus Pater caelestis,
✝ miserere nobis.
Deus Fili, Redemptor mundi,
✝ miserere nobis.
Deus Spiritus Sancte,
✝ miserere nobis.
Sancta Trinitas, unus Deus,
✝ miserere nobis.

Sancta Maria,
✝ ora pro nobis.
Sancta Dei Genetrix,
✝ ora pro nobis.
Sancta Virgo virginum,
✝ ora pro nobis.
Mater Christi,
✝ ora pro nobis.
Mater Ecclesiae,
✝ ora pro nobis.
Mater misericordiae,
✝ ora pro nobis.
Mater divinae gratiae,
✝ ora pro nobis.
Mater spei,
✝ ora pro nobis.
Mater purissima,
✝ ora pro nobis.
Mater castissima,
✝ ora pro nobis.
Mater semper virgo,
✝ ora pro nobis.
Mater immaculata,
✝ ora pro nobis.
Mater boni consilii,
✝ ora pro nobis.
Mater Creatoris,
✝ ora pro nobis.
Mater Salvatoris,
✝ ora pro nobis.

Virgo prudentissima,
✝ ora pro nobis.
Virgo veneranda,
✝ ora pro nobis.
Virgo praedicanda,
✝ ora pro nobis.
Virgo potens,
✝ ora pro nobis.
Virgo clemens,
✝ ora pro nobis.
Virgo fidelis,
✝ ora pro nobis.
Speculum iustitiae,
✝ ora pro nobis.
Sedes sapientiae,
✝ ora pro nobis.
Causa nostrae laetitiae,
✝ ora pro nobis.
Vas spirituale,
✝ ora pro nobis.
Vas honorabile,
✝ ora pro nobis.
Vas insigne devotionis,
✝ ora pro nobis.
Rosa mystica,
✝ ora pro nobis.
Turris Davidica,
✝ ora pro nobis.
Turris eburnea,
✝ ora pro nobis.
Domus aurea,
✝ ora pro nobis.
Foederis arca,
✝ ora pro nobis.
Ianua caeli,
✝ ora pro nobis.
Stella matutina,
✝ ora pro nobis.
Salus infirmorum,
✝ ora pro nobis.
Refugium peccatorum,
✝ ora pro nobis.
Solacium migrantium,
✝ ora pro nobis.
Consolatrix afflictorum,
✝ ora pro nobis.
Venia peccatorum,
✝ ora pro nobis.
Spes christianorum,
✝ ora pro nobis.
Regina Angelorum,
✝ ora pro nobis.
Regina Patriarcharum,
✝ ora pro nobis.
Regina Prophetarum,
✝ ora pro nobis.
Regina Apostolorum,
✝ ora pro nobis.
Regina Martyrum,
✝ ora pro nobis.
Regina Confessorum,
✝ ora pro nobis.
Regina Virginum,
✝ ora pro nobis.
Regina Sanctorum omnium,
✝ ora pro nobis.
Regina sine labe originali concepta,
✝ ora pro nobis.
Regina in caelum assumpta,
✝ ora pro nobis.
Regina Sacratissimi Rosarii,
✝ ora pro nobis.
Regina pacis,
✝ ora pro nobis.

Agnus Dei, qui tollis peccata mundi,
✝ parce nobis, Domine.
Agnus Dei, qui tollis peccata mundi,
✝ exaudi nos, Domine.
Agnus Dei, qui tollis peccata mundi,
✝ miserere nobis.

Ora pro nobis, Sancta Dei Genetrix.
Ut digni efficiamur promissionibus Christi.
Amen.`,
  oracionFinal: `Offerimus tibi, Domine,
hanc orationem Sancti Rosarii
in honorem sanctissimae Matris tuae,
Virginis Mariae.

Concede nobis,
eius intercessione,
in amore tuo vivere
et vitam aeternam consequi.
Per Christum Dominum nostrum.
Amen.`,
  padrenuestroPapa: `Pater noster…

(intentiones Summi Pontificis)`,
  avemariaFinal: "Ave Maria…",
  gloriaFinal: "Gloria Patri…",
  salve: `Salve, Regina, mater misericordiae,
vita, dulcedo et spes nostra, salve.

Ad te clamamus,
exsules filii Hevae;
ad te suspiramus,
gementes et flentes
in hac lacrimarum valle.

Eia ergo, advocata nostra,
illos tuos misericordes oculos
ad nos converte;
et Iesum, benedictum fructum ventris tui,
nobis post hoc exsilium ostende.

O clemens, o pia,
o dulcis Virgo Maria.

Ora pro nobis, Sancta Dei Genetrix.
Ut digni efficiamur promissionibus Christi.
Amen.`,
  jaculatoria: `Ave Maria purissima.
Sine labe concepta.`,
  completado: `Sanctum Rosarium absolvisti.

Virgo Maria
te benedicat et custodiat
in hoc die.`,
};

/** Textos del rezo en el idioma dado; cae en español ante un valor desconocido. */
export function textosDe(idioma: IdiomaRosario): TextosRosario {
  return idioma === "la" ? TEXTOS_ROSARIO_LA : TEXTOS_ROSARIO_ES;
}
