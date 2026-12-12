const entrada = "";
const ceviche = "";
const pescado = "";
const arroz = "";
const camaron = "";
const cazuela = "";
const encocado = "";
const otros = "";

export type CartaCategory = {
  id: string;
  name: string;
  description: string;
  products: { name: string; price: string; description: string; image: string }[];
};

let imageNumber = 0;
const product = (name: string, price: string, description: string, imageHint: string) => {
  void imageHint;
  imageNumber += 1;
  const extension = imageNumber <= 10 || (imageNumber >= 21 && imageNumber <= 30) ? "png" : "jpg";
  return { name, price, description, image: `/carta/${String(imageNumber).padStart(2, "0")}.${extension}` };
};

const menuItem = (name: string, price: string, description: string, image = "") => ({ name, price, description, image });
const picadaTradicional = "Carne de res, cerdo, pollo, costilla, chorizo, papas criollas, patacones, yuca, mazorca y arepas.";
const granPicada = "Una combinación de carnes, costilla BBQ, chicharrón, camarones, patacones, pescado, chorizos, papas y papachina.";

export const CARTA: CartaCategory[] = [
  { id: "entradas", name: "Entradas", description: "Sabores tradicionales para abrir el apetito.", products: [
    product("Patacones con hogao", "$12.000", "Patacones acompañados de un hogao artesanal con el sabor del Pacífico.", entrada),
    product("Croquetas de papachina", "$15.000", "Papachina, un tubérculo tradicional de las cocinas del Pacífico. Acompañado con: Salsa tártara y limón.", arroz),
    product("Tostones de plátano verde", "$15.000", "Bocados de plátano verde, crocantes y recién preparados.", otros),
    product("Carantanta con hogao", "$10.000", "Carantanta tradicional del Cauca, acompañada de un delicioso hogao artesanal de la Tuba.", ceviche),
  ]},
  { id: "ceviches", name: "Ceviches y cócteles", description: "Frescos, cítricos y con todo el sabor del Pacífico.", products: [
    product("Ceviche de camarón", "$30.000", "Camarones frescos bañados en una mezcla cítrica, con el sabor del mar en cada bocado. Acompañado con: Patacones o galletas saladas", ceviche),
    product("Ceviche mixto", "$40.000", "Una combinación de camarones, pescado y frutos del mar, marinados con un toque de especias que realza su frescura. Acompañado con: Patacones o galletas saladas", cazuela),
    product("Ceviche de pescado", "$30.000", "Trozos de pescado fresco marinados en limón, en una preparación ligera y llena de sabor costero. Acompañados con: Patacones o galletas saladas.", pescado),
    product("Cóctel de camarón", "$35.000", "Jugosos camarones bañados en una salsa especial de la casa, con un toque cítrico y fresco que resalta todo el sabor del mar. Acompañado con: Patacones o galletas saladas.", camaron),
  ]},
  { id: "pescados", name: "Pescados", description: "Preparaciones del Pacífico con acompañamientos de la casa.", products: [
    product("Pescado frito del Pacífico", "$35.000 ? $40.000 ? $45.000", "Pescado entero, crocante por fuera, jugoso por dentro, preparado al estilo tradicional de la costa Pacífica. Acompañado con: Arroz con coco o blanco, patacones, ensalada fresca. Presentaciones de $35.000, $40.000 y $45.000.", pescado),
    product("Pescado en salsa de coco", "$40.000", "Pescado tierno bañado en una salsa cremosa de coco, con notas suaves y aromáticas que evocan la cocina tradicional del Pacífico. Acompañado con: Arroz con coco o blanco, patacones, ensalada fresca.", encocado),
    product("Pescado en salsa de camarones", "$45.000", "Pescado acompañado de una salsa de camarones que combina la suavidad del pescado con la intensidad de los sabores marinos. Acompañado con: Arroz con coco o blanco, patacones y ensalada fresca.", camaron),
    product("Pescado a la plancha", "$30.000", "Filete de pescado sellado a la plancha para conservar su textura jugosa y su sabor natural. Acompañado con: Arroz con coco o blanco, patacones y ensalada fresca.", arroz),
    product("Tapao de pescado", "$35.000", "Preparación tradicional del Pacífico en la que el pescado se cocina con plátano y aliños de la región, dando como resultado un caldo reconfortante y lleno de identidad. Acompañado con: Arroz con coco o blanco y ensalada fresca.", otros),
    product("Sancocho de pescado", "$30.000", "Caldo tradicional preparado con pescado fresco, plátano, yuca y papa, aromatizado con hierbas y especias que evocan el sabor casero de nuestra tierra. Acompañado con: Arroz con coco o blanco, patacones y ensalada fresca.", cazuela),
  ]},
  { id: "arroces", name: "Arroces", description: "Arroces abundantes preparados al momento.", products: [
    product("Arroz marinero", "$40.000", "Arroz preparado con una selección de mariscos, vegetales y especias, integrando los aromas del mar en una receta abundante y llena de tradición. Acompañado con: Papas a la francesa y ensalada fresca.", arroz),
    product("Arroz con camarones", "$40.000", "Arroz sazonado con camarones jugosos, vegetales y especias que aportan un sabor marino irresistible. Acompañado con: Papas a la francesa y ensalada fresca.", camaron),
    product("Arroz con langostinos", "$45.000", "Delicioso arroz preparado con jugosos langostinos, salteados con ajo, cebolla y especias, que se integran para crear una combinación llena de sabor y aroma marino. Acompañado con: Papas a la francesa y ensalada fresca.", ceviche),
    product("Arroz mixto", "$40.000", "Una combinación generosa de pollo, camarones y otros mariscos, mezclados con arroz sazonado para disfrutar de diferentes sabores en un solo plato. Acompañado con: Papas a la francesa y ensalada fresca.", otros),
    product("Arroz con pollo", "$30.000", "Arroz preparado con pollo tierno, vegetales y un delicado balance de especias, ideal para quienes prefieren un sabor tradicional y familiar. Acompañado con: Papas a la francesa y ensalada fresca.", entrada),
  ]},
  { id: "camarones", name: "Camarones y langostinos", description: "Del mar a la mesa en preparaciones llenas de carácter.", products: [
    product("Langostinos apanados", "$40.000", "Langostinos cubiertos con una capa dorada y crujiente, conservando su textura delicada y todo el sabor del mar. Acompañado con: Arroz con coco o blanco, patacones y ensalada fresca.", camaron),
    product("Camarones al coco", "$40.000", "Camarones jugosos bañados en una salsa de coco cremosa y aromática, una preparación que celebra la esencia tropical de la cocina del Pacífico. Acompañado con: Arroz con coco o blanco, patacones y ensalada fresca.", encocado),
    product("Camarones al ajillo", "$40.000", "Camarones salteados en ajo y mantequilla, con un toque de limón y hierbas que resaltan su sabor natural y su delicada textura. Acompañado con: Arroz con coco o blanco, patacones y ensalada fresca.", ceviche),
    product("Pastas con camarones", "$35.000", "Pasta al dente acompañada de camarones salteados y una salsa suave, aromatizada con ajo y hierbas para una experiencia cremosa y sofisticada. Acompañado con: Pan de ajo y ensalada fresca.", arroz),
  ]},
  { id: "cazuelas", name: "Cazuelas", description: "Cremosas, calientes y servidas con acompañamientos.", products: [
    product("Cazuela de mariscos", "$40.000", "Mezcla de camarones, calamares, mejillones y otros frutos del mar, cocinados en una salsa cremosa y sazonada con aromas de la costa. Acompañado con: Arroz con coco o blanco, patacones y ensalada.", cazuela),
    product("Cazuela de langostinos", "$45.000", "Langostinos tiernos preparados en una salsa cremosa y aromática que concentra su sabor y ofrece una presentación especial para los amantes del mar. Acompañado con: Arroz con coco o blanco, patacones y ensalada fresca.", camaron),
    product("Cazuela de pescado", "$40.000", "Trozos de pescado cocinados en una salsa suave, enriquecida con especias y sabores marinos que evocan las recetas tradicionales del litoral Pacífico. Acompañado con: Arroz con coco o blanco, patacones y ensalada.", pescado),
  ]},
  { id: "encocados", name: "Encocados", description: "El coco y los productos del Pacífico como protagonistas.", products: [
    product("Encocado mixto", "$40.000", "Una combinación de pescado, camarones y otros frutos del mar, bañados en una salsa de coco con especias y aliños tradicionales que reúnen lo mejor del litoral Pacífico. Acompañado con: Arroz con coco o blanco, patacones y ensalada fresca.", encocado),
    product("Encocado de langostino", "$45.000", "Langostinos jugosos sumergidos en una salsa de coco cremosa, aromatizada con hierbas y especias que resaltan su sabor delicado y tropical. Acompañado con: Arroz con coco o blanco, patacones y ensalada fresca", camaron),
    product("Encocado de almeja", "$40.000", "Almejas cocinadas en una salsa de coco con hierbas y especias, una preparación de sabor marino profundo que conserva la esencia de la cocina costera. Acompañado con: Arroz con coco o blanco, patacones y ensalada fresca.", cazuela),
    product("Encocado de calamar", "$45.000", "Calamares tiernos preparados en una salsa de coco especiada, con aromas tropicales que aportan carácter y autenticidad a cada bocado. Acompañado con: Arroz con coco o blanco, patacones y ensalada fresca.", ceviche),
    product("Encocado de jaiba", "$45.000", "Carne de jaiba cocinada en una salsa cremosa de coco y aliños del Pacífico, con un sabor delicado y una personalidad profundamente costera. Acompañado con: Arroz con coco o blanco, patacones y ensalada fresca.", pescado),
    product("Encocado de pateburro", "$45.000", "Pateburro preparado en una salsa de coco con hierbas y especias tradicionales, una propuesta que destaca ingredientes representativos de la gastronomía del litoral Pacífico. Acompañado con: Arroz con coco o blanco, patacones y ensalada fresca.", otros),
    product("Encocado de piangua", "$40.000", "Piangua cocinada lentamente en una salsa de coco con aliños tradicionales, ofreciendo un sabor intenso y auténtico que conecta con los saberes ancestrales de las comunidades del Pacífico. Acompañado con: Arroz con coco o blanco, patacones y ensalada fresca.", entrada),
    product("Encocado de tollo", "$35.000", "Tollo cocinado en una salsa de coco sazonada con hierbas y especias, una preparación de tradición costera que combina textura firme y sabores característicos del Pacífico. Acompañado con: Arroz con coco o blanco, patacones y ensalada fresca.", arroz),
  ]},
  { id: "otros", name: "Otros platos", description: "Opciones colombianas y platos para compartir.", products: [
    product("Bandeja paisa", "$40.000", "Un clásico de la cocina colombiana que reúne fríjoles, arroz, carne molida, chicharrón crocante, chorizo, huevo frito, tajada de maduro, arepa y aguacate. Acompañado con: Arepa, aguacate fresco y hogao.", otros),
    product("Costilla tradicional", "$30.000", "Costillas de cerdo asadas y doradas, sazonadas con especias que realzan su sabor y conservan una textura jugosa por dentro. Acompañado con: Arroz, papa a la francesa o papa criolla y ensalada fresca.", entrada),
    product("Costilla ahumada", "$35.000", "Tiernas costillas de cerdo con un distintivo aroma ahumado, preparadas para ofrecer un sabor intenso, jugoso y lleno de carácter. Acompañado con: Arroz, papa a la francesa o papa criolla y ensalada fresca.", pescado),
  ]},
  { id: "picadas", name: "Picadas", description: "Picadas tradicionales y Gran Picada La Tuba.", products: [
    product("Picada tradicional · Personal", "$35.000", picadaTradicional, arroz),
    menuItem("Picada tradicional · Para 2 personas", "$65.000", picadaTradicional, "/carta/38.jpg"),
    menuItem("Picada tradicional · Para 4 a 6 personas", "$130.000", picadaTradicional, "/carta/38.jpg"),
    menuItem("Gran Picada La Tuba · Personal", "$45.000", granPicada),
    menuItem("Gran Picada La Tuba · Para 2 personas", "$75.000", granPicada),
    menuItem("Gran Picada La Tuba · Para 4 a 6 personas", "$180.000", granPicada),
  ]},
  { id: "fritos", name: "Fritos", description: "Empanadas, papas rellenas y otros fritos.", products: [
    menuItem("Empanada de carne", "$3.500", "Empanada frita rellena de carne. Precio por unidad."),
    menuItem("Empanada de pollo", "$3.500", "Empanada frita rellena de pollo. Precio por unidad."),
    menuItem("Empanada de camarón", "$5.000", "Empanada frita rellena de camarón. Precio por unidad."),
    menuItem("Papa aborrajada", "$4.000", "Papa aborrajada, frita y dorada."),
    menuItem("Chorizo santarrosano", "$6.000", "Chorizo santarrosano acompañado de papa criolla y arepa."),
    menuItem("Porción de bofe con papa criolla", "$8.000", "Porción de bofe acompañada de papa criolla."),
    menuItem("Papa rellena de carne y pollo", "$7.500", "Papa rellena tradicional de carne y pollo."),
    menuItem("Papa rellena de camarón", "$8.000", "Papa rellena de camarón."),
  ]},
  { id: "combos-de-fritos", name: "Combos de fritos", description: "Combos de diez empanadas.", products: [
    menuItem("Combo de 10 empanadas de carne y pollo", "$30.000", "Diez empanadas de carne y pollo."),
    menuItem("Combo de 10 empanadas surtidas", "$38.000", "Diez empanadas de sabores surtidos."),
    menuItem("Combo de 10 empanadas de camarón", "$45.000", "Diez empanadas rellenas de camarón."),
  ]},
  { id: "picadas-de-fritos", name: "Picadas de fritos", description: "Fritos para compartir.", products: [
    menuItem("Picada de fritos · Opción 1 · Para 2 personas", "$28.000", "Incluye 1 papa rellena tradicional, 2 empanadas de carne o pollo, 1 porción de bofe, 1 chorizo y papa criolla."),
    menuItem("Picada de fritos · Opción 2 · Para 3 personas", "$42.000", "Incluye 2 papas rellenas de camarón, 3 empanadas surtidas, 1 porción de bofe, 2 chorizos, papa criolla y salsas."),
  ]},
];
