
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import OpenAI from 'openai';
import { AnalysisData, OrthoRecordData } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Initialize OpenAI conditionally to avoid crashes if key is missing during render, 
// though we check before calling.
const getOpenAIClient = () => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.warn("OpenAI API Key missing. Please set OPENAI_API_KEY.");
    return null;
  }
  return new OpenAI({
    apiKey: apiKey,
    dangerouslyAllowBrowser: true // Allowed for this client-side demo
  });
};

// Helper to reliably extract MIME type and clean Base64 data
const parseBase64 = (base64String: string) => {
  if (!base64String.startsWith('data:')) {
      // If no header, assume it is already a raw base64 string.
      // Defaulting to jpeg as it's the most common format for photos.
      return { mimeType: 'image/jpeg', data: base64String };
  }
  
  const [header, data] = base64String.split(',');
  const mimeMatch = header.match(/:(.*?);/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  
  return { mimeType, data };
};

// Keeps using Gemini for 3D Analysis context
export const analyzeDentalScreenshot = async (base64Image: string, data: AnalysisData): Promise<string> => {
  const { mimeType, data: cleanBase64 } = parseBase64(base64Image);

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType,
              data: cleanBase64
            }
          },
          {
            text: `O usuário realizou uma "Análise de Modelo" (Space Analysis) digital em um arquivo STL.
            
            Dados Numéricos Obtidos (Medições do Usuário):
            - Espaço Requerido (Soma das larguras mesiodistais dos dentes): ${data.requiredSpace.toFixed(2)} mm
            - Espaço Presente/Disponível (Perímetro do arco ósseo): ${data.availableSpace.toFixed(2)} mm
            - Discrepância de Modelo (Available - Required): ${data.discrepancy?.toFixed(2)} mm

            Instruções para o Relatório:
            1. **Diagnóstico da Discrepância**: Classifique a discrepância (ex: Nula, Negativa Leve (0 a -4mm), Moderada (-4 a -8mm) ou Severa (> -8mm)). Explique o que isso significa clinicamente (apinhamento vs diastemas).
            2. **Análise Visual da Imagem**: Observe a imagem do modelo anexada para confirmar visualmente a severidade do apinhamento, formato do arco (oval, atrésico, quadrado) e se há rotações ou dentes fora do arco visíveis.
            3. **Sugestão de Planejamento**: Baseado EXCLUSIVAMENTE no valor da discrepância (${data.discrepancy?.toFixed(1)}mm) e na imagem, sugira abordagens possíveis. 
               - Para discrepância negativa leve: stripping/desgaste interproximal, expansão?
               - Para negativa severa: exodontias?
               - Para positiva: fechamento de espaços/implante?
            
            Formato: Markdown, Português do Brasil. Seja direto, técnico e profissional. Termine com um aviso legal padrão.`
          }
        ]
      },
      config: {
        systemInstruction: "Atue como um Ortodontista Especialista.",
      }
    });

    return response.text || "Não foi possível gerar o diagnóstico.";
  } catch (error) {
    console.error("Error calling Gemini:", error);
    throw new Error("Falha ao analisar o modelo com a IA.");
  }
};

// Switch to OpenAI for Medical Record Digitization (Better Vision/OCR)
export const digitizeMedicalRecord = async (base64Image: string): Promise<Partial<OrthoRecordData>> => {
    const openai = getOpenAIClient();
    if (!openai) {
        throw new Error("Chave da OpenAI não configurada.");
    }

    // Ensure we have the full data URI for OpenAI
    const { mimeType, data: cleanBase64 } = parseBase64(base64Image);
    const dataUrl = `data:${mimeType};base64,${cleanBase64}`;

    try {
        const completion = await openai.chat.completions.create({
            model: "gpt-4o",
            messages: [
                {
                    role: "system",
                    content: `Você é um assistente especialista em digitalização de prontuários odontológicos manuscritos (Ficha Clínica de Ortodontia).
                    Sua tarefa é transcrever com precisão EXTREMA os campos preenchidos na imagem.`
                },
                {
                    role: "user",
                    content: [
                        { 
                            type: "text", 
                            text: `Analise esta ficha clínica e extraia os dados para JSON.
                            
                            Regras:
                            1. **Manuscritos**: Transcreva exatamente o que está escrito nos campos de texto (ex: Queixa Principal, Observações).
                            2. **Checkboxes/Seleções**: Identifique qual opção está marcada com um 'X', 'V' ou círculo.
                            
                            Mapeie para este esquema JSON exato. Se um campo não estiver preenchido ou marcado, deixe a string vazia "".
                            
                            JSON Schema:
                            {
                                "queixaPrincipal": "Texto manuscrito completo",
                                "etnia": "Branca/Negra/Amarela/Parda",
                                "doencas": "Texto exato da opção marcada (ex: Não relata)",
                                "alergias": "Sim/Não",
                                "tipoPsicologico": "Normal/Extrovertido/Introvertido",
                                "simetriaFacial": "Simétrica/Assimétrica",
                                "tipoFacial": "Mesofacial/Dolicofacial/Braquifacial",
                                "selamentoLabial": "Presente/Ausente",
                                "relacaoLsLs": "Normal/Diminuído/Aumentado",
                                "espessuraLabial": "Normal/Diminuído/Aumentado",
                                "tonicidadeLabial": "Normal/Diminuído/Aumentado",
                                "tonicidadeMentoniano": "Normal/Diminuído/Aumentado",
                                "presencaZigomatico": "Normal/Diminuído/Aumentado",
                                
                                "simetriaSorriso": "Presente/Ausente",
                                "gengivaIncisivos": "Normal/Diminuído/Aumentado",
                                "corredorBucal": "Normal/Diminuído/Aumentado",

                                "perfil": "Reto/Côncavo/Convexo",
                                "dimensaoVertical": "1/3 faciais proporcionais/etc...",
                                "nariz": "Normal/Pequeno/Grande",
                                "maxila": "Normal/Protruída/Retruída...",
                                "mandibula": "Normal/Proeminente/Deficiente...",
                                "anguloNasolabial": "Normal/Aberto/Fechado",
                                "posicaoLabioSup": "Normal/Protruída/Retruída",
                                "posicaoLabioInf": "Normal/Protruída/Retruída",
                                "mento": "Normal/Proeminente/Deficiente",
                                "sulcoMentolabial": "Normal/Diminuído/Aumentado",

                                "respiracao": "Nasal/Bucal/Mista",
                                "degluticao": "Normal/Atípica",
                                "habitos": "Texto da opção marcada ou Outros",

                                "dentatura": "Decídua/Mista/Permanente",
                                "erupcao": "Normal/Precoce/Tardia",
                                "mordidaCruzada": "Ausente/Anterior/Posterior/Uni/Bi",
                                "linhaMediaSup": "Normal/Desvio p direita/Desvio p esquerda",
                                "linhaMediaInf": "Normal/Desvio p direita/Desvio p esquerda",
                                "curvaSpee": "Normal/Plana/Acentuada/Reversa",
                                "relacaoMolaresDir": "Classe I/II/III",
                                "relacaoMolaresEsq": "Classe I/II/III",
                                "relacaoCaninosDir": "Classe I/II/III",
                                "relacaoCaninosEsq": "Classe I/II/III",
                                
                                "observacoesGerais": "Texto manuscrito das observações finais"
                            }`
                        },
                        {
                            type: "image_url",
                            image_url: {
                                url: dataUrl,
                                detail: "high"
                            }
                        }
                    ]
                }
            ],
            response_format: { type: "json_object" },
            temperature: 0.1 // Low temperature for higher extraction accuracy
        });

        const content = completion.choices[0].message.content;
        return JSON.parse(content || "{}");

    } catch (error: any) {
        console.error("Error digitizing record with OpenAI:", error);
        throw new Error(`Falha ao digitalizar com IA: ${error.message || 'Erro desconhecido'}`);
    }
}
