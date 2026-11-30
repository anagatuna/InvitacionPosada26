// ✏️ Lista oficial de participantes. El formulario y la validación salen de aquí.
//   id      → identificador único (minúsculas y guiones)
//   nombre  → como aparece en la invitación
//   lugares → acompañantes permitidos (0 o 1)
// Después de editarla hay que volver a desplegar la función rsvp.

export type Invitado = { id: string; nombre: string; lugares: 0 | 1 };

export const INVITADOS: Invitado[] = [
  { id: "alejandro-lopez", nombre: "Alejandro López", lugares: 0 },
  { id: "alejandro-ramirez", nombre: "Alejandro Ramírez", lugares: 0 },
  { id: "ana-trevino", nombre: "Ana Treviño", lugares: 0 },
  { id: "david-tellez", nombre: "David Tellez", lugares: 1 },
  { id: "edith-miranda", nombre: "Edith Miranda", lugares: 1 },
  { id: "ever-navarro", nombre: "Ever Navarro", lugares: 0 },
  { id: "giovanni-ceballos", nombre: "Giovanni Ceballos", lugares: 0 },
  { id: "jorge-martinez", nombre: "Jorge Martínez", lugares: 0 },
  { id: "luiso-morales", nombre: "Luiso Morales", lugares: 0 },
  { id: "raul-rodriguez", nombre: "Raúl Rodríguez", lugares: 0 },
  { id: "raul-salomon", nombre: "Raúl Salomón", lugares: 0 },
  { id: "valeria-torres", nombre: "Valeria Torres", lugares: 1 },
];
