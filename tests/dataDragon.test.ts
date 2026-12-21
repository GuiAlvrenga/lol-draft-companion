import { mkdtempSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DataDragon, sanitizeCdnPath } from '../electron/services/dataDragon'

function fakeFetcher(version: string) {
  const urls: string[] = []
  const fetcher = async (url: string) => {
    urls.push(url)
    if (url.endsWith('/api/versions.json')) return Response.json([version, '0.0.1'])
    if (url.endsWith('/champion.json'))
      return Response.json({
        data: {
          Azir: { id: 'Azir', key: '268', name: 'Azir', title: 'o Imperador', tags: ['Mage'], image: { full: 'Azir.png' }, info: { attack: 6, defense: 3, magic: 8, difficulty: 9 } },
          Ahri: { id: 'Ahri', key: '103', name: 'Ahri', title: 'a Raposa', tags: ['Mage'], image: { full: 'Ahri.png' }, info: { attack: 3, defense: 4, magic: 8, difficulty: 5 } },
        },
      })
    if (url.endsWith('/item.json')) return Response.json({ data: { '1001': {}, '3157': {} } })
    if (url.endsWith('.json')) return Response.json({})
    if (url.endsWith('.png')) return new Response(new Uint8Array([137, 80, 78, 71]))
    return new Response('nope', { status: 404 })
  }
  return { fetcher, urls }
}

describe('DataDragon', () => {
  it('baixa o patch, ordena campeões e usa o cache dentro do TTL', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dd-'))
    const { fetcher, urls } = fakeFetcher('15.24.1')
    const dd = new DataDragon(dir, fetcher, () => 24)
    const status = await dd.sync()
    expect(status.version).toBe('15.24.1')
    expect(status.championCount).toBe(2)
    expect(status.itemCount).toBe(2)
    expect(dd.getChampions().map((c) => c.name)).toEqual(['Ahri', 'Azir'])
    expect(urls.some((u) => u.includes('/cdn/15.24.1/data/pt_BR/champion.json'))).toBe(true)

    const before = urls.length
    const dd2 = new DataDragon(dir, fetcher, () => 24)
    await dd2.sync()
    expect(urls.length).toBe(before) // nada baixado de novo
    expect(dd2.getChampions()).toHaveLength(2)

    await dd2.sync(true) // botão "Atualizar": consulta versões, mas não rebaixa o mesmo patch
    expect(urls.slice(before)).toEqual(['https://ddragon.leagueoflegends.com/api/versions.json'])
  })

  it('troca de patch e apaga a versão antiga', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dd-'))
    await new DataDragon(dir, fakeFetcher('15.23.1').fetcher, () => 24).sync()
    const dd = new DataDragon(dir, fakeFetcher('15.24.1').fetcher, () => 24)
    const s = await dd.sync(true)
    expect(s.version).toBe('15.24.1')
    expect(existsSync(join(dir, 'ddragon', '15.23.1'))).toBe(false)
  })

  it('sem internet, segue com o cache e avisa', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dd-'))
    await new DataDragon(dir, fakeFetcher('15.24.1').fetcher, () => 24).sync()
    const offline = new DataDragon(dir, async () => { throw new Error('offline') }, () => 24)
    const s = await offline.sync(true)
    expect(s.version).toBe('15.24.1')
    expect(offline.getChampions()).toHaveLength(2)
    expect(s.error).toMatch(/usando cache/)
  })

  it('cacheia imagens em disco', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dd-'))
    const { fetcher, urls } = fakeFetcher('15.24.1')
    const dd = new DataDragon(dir, fetcher, () => 24)
    expect(await dd.getImage('/15.24.1/img/champion/Azir.png')).not.toBeNull()
    expect(await dd.getImage('/15.24.1/img/champion/Azir.png')).not.toBeNull()
    expect(urls.filter((u) => u.endsWith('Azir.png'))).toHaveLength(1)
  })
})

describe('sanitizeCdnPath', () => {
  it('aceita caminhos de imagem e bloqueia travessia', () => {
    expect(sanitizeCdnPath('/15.24.1/img/champion/Azir.png')).toBe('15.24.1/img/champion/Azir.png')
    expect(sanitizeCdnPath('/img/perk-images/Styles/Domination/Electrocute/Electrocute.png')).not.toBeNull()
    expect(sanitizeCdnPath('/../../secret.png')).toBeNull()
    expect(sanitizeCdnPath('/15.24.1/%2e%2e/x.png')).toBeNull()
    expect(sanitizeCdnPath('/15.24.1/data/pt_BR/champion.json')).toBeNull()
  })
})
