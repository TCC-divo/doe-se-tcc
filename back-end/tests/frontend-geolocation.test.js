const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(
    path.join(__dirname, "../../front-end/script.js"),
    "utf8"
);
const match = source.match(
    /^function obterLocalizacaoAproximada\(opcoes = \{\}\) \{[\s\S]*?^\}/m
);

assert.ok(match, "A função de localização deve existir no script compartilhado.");

function criarLeitorLocalizacao(estadoPermissao, semPermissionsApi = false) {
    let chamadasGeolocalizacao = 0;
    const navigator = {
        geolocation: {
            getCurrentPosition(sucesso) {
                chamadasGeolocalizacao += 1;
                sucesso({ coords: { latitude: -22.321, longitude: -49.081 } });
            }
        }
    };

    if (!semPermissionsApi) {
        navigator.permissions = {
            async query() {
                return { state: estadoPermissao };
            }
        };
    }

    const contexto = vm.createContext({ navigator });
    vm.runInContext(`${match[0]}; globalThis.obterLocalizacaoAproximada = obterLocalizacaoAproximada;`, contexto);

    return {
        obter: contexto.obterLocalizacaoAproximada,
        chamadas: () => chamadasGeolocalizacao
    };
}

test("carregamento automático não solicita localização sem permissão prévia", async () => {
    const leitor = criarLeitorLocalizacao("prompt");
    assert.equal(await leitor.obter({ somentePermissaoConcedida: true }), null);
    assert.equal(leitor.chamadas(), 0);
});

test("carregamento automático usa localização somente se já autorizada", async () => {
    const leitor = criarLeitorLocalizacao("granted");
    const local = await leitor.obter({ somentePermissaoConcedida: true });
    assert.deepEqual(JSON.parse(JSON.stringify(local)), {
        latitude: -22.32,
        longitude: -49.08
    });
    assert.equal(leitor.chamadas(), 1);
});

test("sem Permissions API o carregamento automático não dispara prompt", async () => {
    const leitor = criarLeitorLocalizacao(undefined, true);
    assert.equal(await leitor.obter({ somentePermissaoConcedida: true }), null);
    assert.equal(leitor.chamadas(), 0);
});

test("chamada explícita continua podendo solicitar localização", async () => {
    const leitor = criarLeitorLocalizacao("denied");
    const local = await leitor.obter();
    assert.equal(local.latitude, -22.32);
    assert.equal(leitor.chamadas(), 1);
});
