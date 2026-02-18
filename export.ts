import PDFDocument from "pdfkit";
import * as XLSX from "xlsx";
import { Client } from "../drizzle/schema";
import archiver from "archiver";

/**
 * Gera um PDF individual com todos os dados detalhados de um cliente
 */
export function generateSingleClientPDF(client: Client): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: "A4",
        margin: 40,
      });

      const buffers: Buffer[] = [];
      doc.on("data", (chunk: Buffer) => buffers.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(buffers)));
      doc.on("error", reject);

      // Header
      doc
        .fontSize(20)
        .font("Helvetica-Bold")
        .text("FICHA DO CLIENTE", { align: "center" });

      doc
        .fontSize(10)
        .font("Helvetica")
        .text(`Gerado em: ${new Date().toLocaleDateString("pt-BR")}`, {
          align: "center",
        });

      doc.moveTo(40, doc.y).lineTo(doc.page.width - 40, doc.y).stroke();
      doc.moveDown(1);

      // Dados Pessoais
      doc.fontSize(12).font("Helvetica-Bold").text("DADOS PESSOAIS");
      doc.moveDown(0.3);
      doc.fontSize(10).font("Helvetica");
      doc.text(`Nome Completo: ${client.nomeCompleto}`);
      doc.text(`CPF: ${client.cpf}`);
      doc.text(`RG: ${client.rg}`);
      doc.text(`Data de Nascimento: ${client.dataNascimento || "-"}`);
      doc.text(`Nome da Mãe: ${client.nomeMae || "-"}`);
      doc.moveDown(0.5);

      // Endereço
      doc.fontSize(12).font("Helvetica-Bold").text("ENDEREÇO");
      doc.moveDown(0.3);
      doc.fontSize(10).font("Helvetica");
      doc.text(`CEP: ${client.cep}`);
      doc.text(`Rua: ${client.nomeRua}`);
      doc.text(`Número: ${client.numeroResidencia}`);
      if (client.complemento) {
        doc.text(`Complemento: ${client.complemento}`);
      }
      doc.text(`Bairro: ${client.bairro}`);
      doc.text(`Cidade: ${client.cidade}`);
      doc.text(`Estado: ${client.estado}`);
      doc.moveDown(0.5);

      // Contato
      doc.fontSize(12).font("Helvetica-Bold").text("CONTATO");
      doc.moveDown(0.3);
      doc.fontSize(10).font("Helvetica");
      doc.text(`Celular: ${client.telCelular}`);
      doc.text(`Telefone Fixo: ${client.telFixo || "-"}`);
      doc.text(`Email: ${client.email || "-"}`);
      doc.moveDown(0.5);

      // Metadados
      doc.fontSize(12).font("Helvetica-Bold").text("INFORMAÇÕES DO CADASTRO");
      doc.moveDown(0.3);
      doc.fontSize(10).font("Helvetica");
      doc.text(`Data de Cadastro: ${new Date(client.createdAt).toLocaleDateString("pt-BR")}`);
      doc.text(`Última Atualização: ${new Date(client.updatedAt).toLocaleDateString("pt-BR")}`);

      // Rodapé
      doc.moveDown(2);
      doc.moveTo(40, doc.y).lineTo(doc.page.width - 40, doc.y).stroke();
      doc
        .fontSize(8)
        .font("Helvetica")
        .text("Sistema de Gestão de Loja", { align: "center" });

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Gera um PDF com os dados dos clientes
 */
export function generateClientsPDF(clients: Client[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: "A4",
        margin: 40,
      });

      const buffers: Buffer[] = [];
      doc.on("data", (chunk: Buffer) => buffers.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(buffers)));
      doc.on("error", reject);

      // Header
      doc
        .fontSize(24)
        .font("Helvetica-Bold")
        .text("Relatório de Clientes", { align: "center" });

      doc
        .fontSize(10)
        .font("Helvetica")
        .text(`Gerado em: ${new Date().toLocaleDateString("pt-BR")}`, {
          align: "center",
        });

      doc.moveDown(0.5);

      // Resumo
      doc
        .fontSize(12)
        .font("Helvetica-Bold")
        .text(`Total de Clientes: ${clients.length}`);

      doc.moveDown(1);

      // Tabela de clientes
      const startY = doc.y;
      const pageWidth = doc.page.width - 80;
      const colWidth = pageWidth / 5;

      // Headers da tabela
      doc.fontSize(10).font("Helvetica-Bold");
      doc.rect(40, doc.y, pageWidth, 20).fill("#f0f0f0");
      doc.fillColor("#000");

      const headers = ["Nome", "CPF", "Telefone", "Cidade", "Email"];
      let xPos = 50;

      headers.forEach((header) => {
        doc.text(header, xPos, doc.y + 5, { width: colWidth - 10 });
        xPos += colWidth;
      });

      doc.moveDown(1.5);

      // Dados dos clientes
      doc.fontSize(9).font("Helvetica");

      clients.forEach((client, index) => {
        // Verificar se precisa de nova página
        if (doc.y > doc.page.height - 100) {
          doc.addPage();
        }

        // Cor alternada de fundo
        if (index % 2 === 0) {
          doc.rect(40, doc.y, pageWidth, 18).fill("#f9f9f9");
          doc.fillColor("#000");
        }

        xPos = 50;
        const rowData = [
          client.nomeCompleto.substring(0, 20),
          client.cpf,
          client.telCelular.substring(0, 15),
          client.cidade,
          client.email || "-",
        ];

        rowData.forEach((data) => {
          doc.text(data, xPos, doc.y, { width: colWidth - 10 });
          xPos += colWidth;
        });

        doc.moveDown(1.3);
      });

      // Rodapé
      doc.moveDown(1);
      doc
        .fontSize(8)
        .font("Helvetica")
        .text("Sistema de Gestão de Loja", { align: "center" });
      doc.text(`Página ${doc.bufferedPageRange().count}`, { align: "center" });

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Gera um arquivo Excel com os dados dos clientes
 */
export function generateClientsExcel(clients: Client[]): Buffer {
  try {
    // Preparar dados para o Excel
    const data = clients.map((client) => ({
      "Nome Completo": client.nomeCompleto,
      CPF: client.cpf,
      RG: client.rg,
      "Data de Nascimento": client.dataNascimento || "-",
      "Nome da Mãe": client.nomeMae || "-",
      CEP: client.cep,
      Rua: client.nomeRua,
      Número: client.numeroResidencia,
      Complemento: client.complemento || "-",
      Bairro: client.bairro,
      Cidade: client.cidade,
      Estado: client.estado,
      "Celular": client.telCelular,
      "Telefone Fixo": client.telFixo || "-",
      Email: client.email || "-",
      "Data de Cadastro": new Date(client.createdAt).toLocaleDateString("pt-BR"),
      "Última Atualização": new Date(client.updatedAt).toLocaleDateString("pt-BR"),
    }));

    // Criar workbook
    const worksheet = XLSX.utils.json_to_sheet(data);

    // Ajustar largura das colunas
    const colWidths = [
      { wch: 25 }, // Nome Completo
      { wch: 15 }, // CPF
      { wch: 15 }, // RG
      { wch: 18 }, // Data de Nascimento
      { wch: 20 }, // Nome da Mãe
      { wch: 12 }, // CEP
      { wch: 25 }, // Rua
      { wch: 10 }, // Número
      { wch: 15 }, // Complemento
      { wch: 15 }, // Bairro
      { wch: 15 }, // Cidade
      { wch: 8 }, // Estado
      { wch: 15 }, // Celular
      { wch: 15 }, // Telefone Fixo
      { wch: 20 }, // Email
      { wch: 15 }, // Data de Cadastro
      { wch: 15 }, // Última Atualização
    ];

    worksheet["!cols"] = colWidths;

    // Estilizar header
    const range = XLSX.utils.decode_range(worksheet["!ref"] || "A1");
    for (let C = range.s.c; C <= range.e.c; ++C) {
      const address = XLSX.utils.encode_col(C) + "1";
      if (!worksheet[address]) continue;
      worksheet[address].s = {
        font: { bold: true, color: { rgb: "FFFFFF" } },
        fill: { fgColor: { rgb: "366092" } },
        alignment: { horizontal: "center", vertical: "center" },
      };
    }

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Clientes");

    // Gerar buffer
    return XLSX.write(workbook, { bookType: "xlsx", type: "buffer" });
  } catch (error) {
    throw new Error(`Erro ao gerar Excel: ${error}`);
  }
}

/**
 * Gera um CSV com os dados dos clientes
 */
export function generateClientsCSV(clients: Client[]): string {
  try {
    const headers = [
      "Nome Completo",
      "CPF",
      "RG",
      "Data de Nascimento",
      "Nome da Mãe",
      "CEP",
      "Rua",
      "Número",
      "Complemento",
      "Bairro",
      "Cidade",
      "Estado",
      "Celular",
      "Telefone Fixo",
      "Email",
      "Data de Cadastro",
    ];

    const rows = clients.map((client) => [
      `"${client.nomeCompleto}"`,
      `"${client.cpf}"`,
      `"${client.rg}"`,
      `"${client.dataNascimento || ""}"`,
      `"${client.nomeMae || ""}"`,
      `"${client.cep}"`,
      `"${client.nomeRua}"`,
      `"${client.numeroResidencia}"`,
      `"${client.complemento || ""}"`,
      `"${client.bairro}"`,
      `"${client.cidade}"`,
      `"${client.estado}"`,
      `"${client.telCelular}"`,
      `"${client.telFixo || ""}"`,
      `"${client.email || ""}"`,
      `"${new Date(client.createdAt).toLocaleDateString("pt-BR")}"`,
    ]);

    const csv = [headers.join(","), ...rows.map((row) => row.join(","))].join(
      "\n"
    );

    return csv;
  } catch (error) {
    throw new Error(`Erro ao gerar CSV: ${error}`);
  }
}

/**
 * Gera múltiplos PDFs (um para cada cliente) em um arquivo ZIP
 */
export async function generateMultiplePDFsZip(clients: Client[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const buffers: Buffer[] = [];
      const archive = archiver("zip", { zlib: { level: 9 } });

      archive.on("data", (chunk: Buffer) => buffers.push(chunk));
      archive.on("end", () => resolve(Buffer.concat(buffers)));
      archive.on("error", reject);

      archive.on("warning", (err: any) => {
        if (err.code !== "ENOENT") {
          reject(err);
        }
      });

      // Gerar um PDF para cada cliente
      let completed = 0;
      const pdfs: Promise<void>[] = clients.map(async (client) => {
        const pdfBuffer = await generateSingleClientPDF(client);
        const filename = `${client.nomeCompleto.replace(/\s+/g, "_")}-${new Date().toISOString().split("T")[0]}.pdf`;
        archive.append(pdfBuffer, { name: filename });
        completed++;
      });

      Promise.all(pdfs)
        .then(() => {
          archive.finalize();
        })
        .catch(reject);
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Gera múltiplos Excels (um para cada cliente) em um arquivo ZIP
 */
export function generateMultipleExcelsZip(clients: Client[]): Buffer {
  return new Promise((resolve, reject) => {
    try {
      const buffers: Buffer[] = [];
      const archive = archiver("zip", { zlib: { level: 9 } });

      archive.on("data", (chunk: Buffer) => buffers.push(chunk));
      archive.on("end", () => resolve(Buffer.concat(buffers)));
      archive.on("error", reject);

      // Gerar um Excel para cada cliente
      clients.forEach((client) => {
        const excelBuffer = generateSingleClientExcel(client);
        const filename = `${client.nomeCompleto.replace(/\s+/g, "_")}-${new Date().toISOString().split("T")[0]}.xlsx`;
        archive.append(excelBuffer, { name: filename });
      });

      archive.finalize();
    } catch (error) {
      reject(error);
    }
  }) as any;
}

/**
 * Gera um Excel individual com todos os dados de um cliente
 */
export function generateSingleClientExcel(client: Client): Buffer {
  try {
    const data = [
      {
        Campo: "Nome Completo",
        Valor: client.nomeCompleto,
      },
      {
        Campo: "CPF",
        Valor: client.cpf,
      },
      {
        Campo: "RG",
        Valor: client.rg,
      },
      {
        Campo: "Data de Nascimento",
        Valor: client.dataNascimento || "-",
      },
      {
        Campo: "Nome da Mãe",
        Valor: client.nomeMae || "-",
      },
      {
        Campo: "CEP",
        Valor: client.cep,
      },
      {
        Campo: "Rua",
        Valor: client.nomeRua,
      },
      {
        Campo: "Número",
        Valor: client.numeroResidencia,
      },
      {
        Campo: "Complemento",
        Valor: client.complemento || "-",
      },
      {
        Campo: "Bairro",
        Valor: client.bairro,
      },
      {
        Campo: "Cidade",
        Valor: client.cidade,
      },
      {
        Campo: "Estado",
        Valor: client.estado,
      },
      {
        Campo: "Celular",
        Valor: client.telCelular,
      },
      {
        Campo: "Telefone Fixo",
        Valor: client.telFixo || "-",
      },
      {
        Campo: "Email",
        Valor: client.email || "-",
      },
      {
        Campo: "Data de Cadastro",
        Valor: new Date(client.createdAt).toLocaleDateString("pt-BR"),
      },
      {
        Campo: "Última Atualização",
        Valor: new Date(client.updatedAt).toLocaleDateString("pt-BR"),
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(data);
    const colWidths = [{ wch: 25 }, { wch: 40 }];
    worksheet["!cols"] = colWidths;

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, client.nomeCompleto.substring(0, 31));

    return XLSX.write(workbook, { bookType: "xlsx", type: "buffer" });
  } catch (error) {
    throw new Error(`Erro ao gerar Excel: ${error}`);
  }
}

/**
 * Gera múltiplos CSVs (um para cada cliente) em um arquivo ZIP
 */
export function generateMultipleCSVsZip(clients: Client[]): Buffer {
  return new Promise((resolve, reject) => {
    try {
      const buffers: Buffer[] = [];
      const archive = archiver("zip", { zlib: { level: 9 } });

      archive.on("data", (chunk: Buffer) => buffers.push(chunk));
      archive.on("end", () => resolve(Buffer.concat(buffers)));
      archive.on("error", reject);

      // Gerar um CSV para cada cliente
      clients.forEach((client) => {
        const csvContent = generateSingleClientCSV(client);
        const filename = `${client.nomeCompleto.replace(/\s+/g, "_")}-${new Date().toISOString().split("T")[0]}.csv`;
        archive.append(csvContent, { name: filename });