"""Gera as falas do app (bola inteira, letra e número separados, bingo) com a voz grátis. Rodar: python build-voz.py"""
import asyncio, pathlib, edge_tts
UN = "zero um dois três quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove".split()
DZ = {2: "vinte", 3: "trinta", 4: "quarenta", 5: "cinquenta", 6: "sessenta", 7: "setenta", 8: "oitenta", 9: "noventa"}
LETRA = ["Bê", "Í", "Ene", "Gê", "Ó"]
def extenso(n):
    if n < 20: return UN[n]
    if n == 100: return "cem"
    return DZ[n // 10] + (f" e {UN[n % 10]}" if n % 10 else "")
falas = {str(n): f"{LETRA[(n - 1) // 15]}... {extenso(n)}!" for n in range(1, 76)}
falas |= {f"numero-{n}": f"{extenso(n).capitalize()}!" for n in range(1, 101)}  # até 100 por causa da pedra maior
falas["numero-1"] = "Número um!"  # "um" sozinho soa como "hum"
falas |= {f"letra-{l}": f"Letra {l}!" for l in "BINGO"}
falas["maior"] = "Temos a pedra maior!"
falas["bingo"] = "Bingo! Vamos conferir a cartela!"
pasta = pathlib.Path(__file__).parent / "app" / "voz"
sem = asyncio.Semaphore(6)
async def gera(nome, texto):
    if (pasta / f"{nome}.mp3").exists(): return  # apague o mp3 para gerar de novo
    async with sem:
        await edge_tts.Communicate(texto, "pt-BR-ThalitaMultilingualNeural", rate="+4%").save(str(pasta / f"{nome}.mp3"))
async def main():
    await asyncio.gather(*(gera(*f) for f in falas.items()))
    ruins = [f for f in falas if (pasta / f"{f}.mp3").stat().st_size < 3000]
    assert not ruins, ruins
asyncio.run(main())
