import { sql } from "@vercel/postgres";

export async function guardarRegistro(datos) {
  try {
    console.log("guardarRegistro: iniciando inserción");
    const result = await sql`
      INSERT INTO registros (
        id, nombre, email, celular, pais, provincia, direccion,
        tienda, sucursal, fecha_compra, productos, linea,
        doble, garantias, contacto, fecha_nacimiento,
        rango_edad, genero, civil, vivienda, red, conocio, marca, pagina
      ) VALUES (
        ${datos.id}, ${datos.nombre}, ${datos.email}, ${datos.celular},
        ${datos.pais}, ${datos.provincia}, ${datos.direccion},
        ${datos.tienda}, ${datos.sucursal}, ${datos.fecha_compra},
        ${datos.productos}, ${datos.linea},
        ${datos.doble}, ${datos.garantias}, ${datos.contacto},
        ${datos.fecha_nacimiento}, ${datos.rango_edad}, ${datos.genero},
        ${datos.civil}, ${datos.vivienda}, ${datos.red},
        ${datos.conocio}, ${datos.marca}, ${datos.pagina}
      )
    `;
    console.log("guardarRegistro: inserción exitosa");
    return result;
  } catch (error) {
    console.error("guardarRegistro ERROR:", error.message, error.code);
    throw error;
  }
}

export async function obtenerTodos() {
  try {
    const result = await sql`SELECT * FROM registros ORDER BY created_at DESC`;
    return result.rows;
  } catch (error) {
    console.error("Error obteniendo registros:", error);
    throw error;
  }
}
