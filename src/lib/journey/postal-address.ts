import { z } from "zod";

const addressSchema = z.object({
  logradouro: z.string(),
  bairro: z.string(),
  localidade: z.string().min(1),
  uf: z.string().length(2),
});

export async function lookupPostalAddress(cep: string) {
  const digits = cep.replace(/\D/g, "");
  if (digits.length !== 8) throw new Error("Informe um CEP com 8 dígitos.");
  const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`, {
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok)
    throw new Error("Não foi possível buscar o CEP. Preencha o endereço manualmente.");
  const address = addressSchema.safeParse(await response.json());
  if (!address.success)
    throw new Error("CEP não encontrado. Confira o número ou preencha o endereço manualmente.");
  return {
    street: address.data.logradouro,
    neighborhood: address.data.bairro,
    city: address.data.localidade,
    state: address.data.uf,
  };
}
