import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import { createClient, getClientsByUserId, getClientById, updateClient, deleteClient, getClientByCPF } from "./db";
import { TRPCError } from "@trpc/server";
import { generateClientsPDF, generateClientsExcel, generateClientsCSV, generateSingleClientPDF, generateMultiplePDFsZip, generateMultipleExcelsZip, generateMultipleCSVsZip, generateSingleClientExcel, generateSingleClientCSV } from "./export";

// Validacao de dados do cliente
const clientInputSchema = z.object({
  nomeCompleto: z.string().min(3, "Nome deve ter pelo menos 3 caracteres"),
  cpf: z.string().regex(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/, "CPF invalido"),
  rg: z.string().min(1, "RG é obrigatório"),
  dataNascimento: z.string().optional(),
  nomeMae: z.string().optional(),
  cep: z.string().regex(/^\d{5}-\d{3}$/, "CEP invalido"),
  nomeRua: z.string().min(3, "Nome da rua invalido"),
  numeroResidencia: z.string().min(1, "Numero invalido"),
  complemento: z.string().optional(),
  bairro: z.string().min(2, "Bairro invalido"),
  cidade: z.string().min(2, "Cidade invalida"),
  estado: z.string().length(2, "Estado deve ter 2 caracteres"),
  telCelular: z.string().min(10, "Celular invalido"),
  telFixo: z.string().optional(),
  email: z.string().optional().or(z.literal("")),
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  // CLIENTS ROUTER
  clients: router({
    // Listar todos os clientes do usuario
    list: protectedProcedure.query(async ({ ctx }) => {
      try {
        const clientsList = await getClientsByUserId(ctx.user.id);
        return clientsList;
      } catch (error) {
        console.error("Erro ao listar clientes:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Erro ao listar clientes",
        });
      }
    }),

    // Criar novo cliente
    create: protectedProcedure
      .input(clientInputSchema)
      .mutation(async ({ ctx, input }) => {
        try {
          // Verificar se CPF ja existe
          const existingClient = await getClientByCPF(input.cpf, ctx.user.id);
          if (existingClient) {
            throw new TRPCError({
              code: "CONFLICT",
              message: "Este CPF ja esta cadastrado",
            });
          }

          const result = await createClient({
            userId: ctx.user.id,
            ...input,
          });

          return {
            success: true,
            message: "Cliente cadastrado com sucesso!",
          };
        } catch (error) {
          if (error instanceof TRPCError) {
            throw error;
          }
          console.error("Erro ao criar cliente:", error);
          
          // Melhor tratamento de erros
          if (error instanceof Error) {
            const errorMsg = error.message;
            if (errorMsg.includes("Duplicate entry")) {
              throw new TRPCError({
                code: "CONFLICT",
                message: "Este CPF ja esta cadastrado",
              });
            }
          }
          
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Erro ao cadastrar cliente. Verifique se todos os dados estao corretos.",
          });
        }
      }),

    // Obter detalhes de um cliente
    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ ctx, input }) => {
        try {
          const client = await getClientById(input.id, ctx.user.id);
          if (!client) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Cliente nao encontrado",
            });
          }
          return client;
        } catch (error) {
          if (error instanceof TRPCError) {
            throw error;
          }
          console.error("Erro ao obter cliente:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Erro ao obter cliente",
          });
        }
      }),

    // Atualizar cliente
    update: protectedProcedure
      .input(
        z.object({
          id: z.number(),
          data: clientInputSchema.partial(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        try {
          const client = await getClientById(input.id, ctx.user.id);
          if (!client) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Cliente nao encontrado",
            });
          }

          await updateClient(input.id, ctx.user.id, input.data);

          return {
            success: true,
            message: "Cliente atualizado com sucesso!",
          };
        } catch (error) {
          if (error instanceof TRPCError) {
            throw error;
          }
          console.error("Erro ao atualizar cliente:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Erro ao atualizar cliente",
          });
        }
      }),

    // Deletar cliente
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        try {
          const client = await getClientById(input.id, ctx.user.id);
          if (!client) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Cliente nao encontrado",
            });
          }

          await deleteClient(input.id, ctx.user.id);

          return {
            success: true,
            message: "Cliente deletado com sucesso!",
          };
        } catch (error) {
          if (error instanceof TRPCError) {
            throw error;
          }
          console.error("Erro ao deletar cliente:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Erro ao deletar cliente",
          });
        }
      }),

    // Exportar PDF individual de um cliente
    exportSinglePDF: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        try {
          const client = await getClientById(input.id, ctx.user.id);
          if (!client) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Cliente nao encontrado",
            });
          }

          const pdfBuffer = await generateSingleClientPDF(client);
          const base64 = pdfBuffer.toString("base64");

          return {
            success: true,
            data: base64,
            filename: `${client.nomeCompleto.replace(/\s+/g, "_")}-${new Date().toISOString().split("T")[0]}.pdf`,
            mimeType: "application/pdf",
          };
        } catch (error) {
          if (error instanceof TRPCError) {
            throw error;
          }
          console.error("Erro ao exportar PDF individual:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Erro ao exportar PDF",
          });
        }
      }),

    // Exportar Excel individual de um cliente
    exportSingleExcel: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        try {
          const client = await getClientById(input.id, ctx.user.id);
          if (!client) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Cliente nao encontrado",
            });
          }

          const excelBuffer = generateSingleClientExcel(client);
          const base64 = excelBuffer.toString("base64");

          return {
            success: true,
            data: base64,
            filename: `${client.nomeCompleto.replace(/\s+/g, "_")}-${new Date().toISOString().split("T")[0]}.xlsx`,
            mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          };
        } catch (error) {
          if (error instanceof TRPCError) {
            throw error;
          }
          console.error("Erro ao exportar Excel individual:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Erro ao exportar Excel",
          });
        }
      }),

    // Exportar CSV individual de um cliente
    exportSingleCSV: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        try {
          const client = await getClientById(input.id, ctx.user.id);
          if (!client) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Cliente nao encontrado",
            });
          }

          const csvContent = generateSingleClientCSV(client);
          const base64 = Buffer.from(csvContent).toString("base64");

          return {
            success: true,
            data: base64,
            filename: `${client.nomeCompleto.replace(/\s+/g, "_")}-${new Date().toISOString().split("T")[0]}.csv`,
            mimeType: "text/csv",
          };
        } catch (error) {
          if (error instanceof TRPCError) {
            throw error;
          }
          console.error("Erro ao exportar CSV individual:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Erro ao exportar CSV",
          });
        }
      }),

    // Exportar clientes em PDF
    exportPDF: protectedProcedure.mutation(async ({ ctx }) => {
      try {
        const clientsList = await getClientsByUserId(ctx.user.id);
        if (clientsList.length === 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Nenhum cliente para exportar",
          });
        }

        const pdfBuffer = await generateClientsPDF(clientsList);
        const base64 = pdfBuffer.toString("base64");

        return {
          success: true,
          data: base64,
          filename: `clientes-${new Date().toISOString().split("T")[0]}.pdf`,
          mimeType: "application/pdf",
        };
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error;
        }
        console.error("Erro ao exportar PDF:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Erro ao exportar PDF",
        });
      }
    }),

    // Exportar clientes em Excel
    exportExcel: protectedProcedure.mutation(async ({ ctx }) => {
      try {
        const clientsList = await getClientsByUserId(ctx.user.id);
        if (clientsList.length === 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Nenhum cliente para exportar",
          });
        }

        const excelBuffer = generateClientsExcel(clientsList);
        const base64 = excelBuffer.toString("base64");

        return {
          success: true,
          data: base64,
          filename: `clientes-${new Date().toISOString().split("T")[0]}.xlsx`,
          mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        };
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error;
        }
        console.error("Erro ao exportar Excel:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Erro ao exportar Excel",
        });
      }
    }),

    // Exportar clientes em CSV
    exportCSV: protectedProcedure.mutation(async ({ ctx }) => {
      try {
        const clientsList = await getClientsByUserId(ctx.user.id);
        if (clientsList.length === 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Nenhum cliente para exportar",
          });
        }

        const csv = generateClientsCSV(clientsList);
        const base64 = Buffer.from(csv).toString("base64");

        return {
          success: true,
          data: base64,
          filename: `clientes-${new Date().toISOString().split("T")[0]}.csv`,
          mimeType: "text/csv",
        };
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error;
        }
        console.error("Erro ao exportar CSV:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Erro ao exportar CSV",
        });
      }
    }),

    // Exportar múltiplos PDFs em ZIP
    exportMultiplePDFs: protectedProcedure
      .input(z.object({ clientIds: z.array(z.number()).optional() }))
      .mutation(async ({ ctx, input }) => {
        try {
          let clientsList;
          if (input.clientIds && input.clientIds.length > 0) {
            // Buscar apenas os clientes selecionados
            const allClients = await getClientsByUserId(ctx.user.id);
            clientsList = allClients.filter((c) => input.clientIds!.includes(c.id));
          } else {
            // Buscar todos os clientes
            clientsList = await getClientsByUserId(ctx.user.id);
          }

          if (clientsList.length === 0) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "Nenhum cliente para exportar",
            });
          }

          const zipBuffer = await generateMultiplePDFsZip(clientsList);
          const base64 = zipBuffer.toString("base64");

          return {
            success: true,
            data: base64,
            filename: `clientes-pdfs-${new Date().toISOString().split("T")[0]}.zip`,
            mimeType: "application/zip",
          };
        } catch (error) {
          if (error instanceof TRPCError) {
            throw error;
          }
          console.error("Erro ao exportar múltiplos PDFs:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Erro ao exportar PDFs",
          });
        }
      }),

    // Exportar múltiplos Excels em ZIP
    exportMultipleExcels: protectedProcedure
      .input(z.object({ clientIds: z.array(z.number()).optional() }))
      .mutation(async ({ ctx, input }) => {
        try {
          let clientsList;
          if (input.clientIds && input.clientIds.length > 0) {
            const allClients = await getClientsByUserId(ctx.user.id);
            clientsList = allClients.filter((c) => input.clientIds!.includes(c.id));
          } else {
            clientsList = await getClientsByUserId(ctx.user.id);
          }

          if (clientsList.length === 0) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "Nenhum cliente para exportar",
            });
          }

          const zipBuffer = generateMultipleExcelsZip(clientsList);
          const base64 = zipBuffer.toString("base64");

          return {
            success: true,
            data: base64,
            filename: `clientes-excels-${new Date().toISOString().split("T")[0]}.zip`,
            mimeType: "application/zip",
          };
        } catch (error) {
          if (error instanceof TRPCError) {
            throw error;
          }
          console.error("Erro ao exportar múltiplos Excels:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Erro ao exportar Excels",
          });
        }
      }),

    // Exportar múltiplos CSVs em ZIP
    exportMultipleCSVs: protectedProcedure
      .input(z.object({ clientIds: z.array(z.number()).optional() }))
      .mutation(async ({ ctx, input }) => {
        try {
          let clientsList;
          if (input.clientIds && input.clientIds.length > 0) {
            const allClients = await getClientsByUserId(ctx.user.id);
            clientsList = allClients.filter((c) => input.clientIds!.includes(c.id));
          } else {
            clientsList = await getClientsByUserId(ctx.user.id);
          }

          if (clientsList.length === 0) {
(Content truncated due to size limit. Use line ranges to read remaining content)