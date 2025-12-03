# AgentFlow Nachrichtenfluss - Technische Dokumentation

> **Erstellt:** 2025-12-02
> **Zweck:** Dokumentation des Nachrichtenflusses für Agentic Workflows in Flowise

---

## Übersicht

Diese Dokumentation beschreibt den kompletten Nachrichtenfluss von der UI bis zur Antwort für Agentic Workflows.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           ARCHITEKTUR ÜBERSICHT                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│   UI (React)              Server (Express)              Engine              │
│   ───────────             ────────────────              ──────              │
│                                                                             │
│   ChatMessage.tsx    →    /api/v1/predictions/:id   →   buildChatflow.ts   │
│        │                        │                            │              │
│        │                        ↓                            ↓              │
│        │              predictionsController        isAgentFlow Check        │
│        │                        │                     │           │         │
│        │                        ↓                     ↓           ↓         │
│        │              buildChatflow()           AgentFlow    NormalFlow     │
│        │                        │                  │                        │
│        │                        │                  ↓                        │
│        │                        │         buildAgentGraph.ts                │
│        │                        │                  │                        │
│        │                        │                  ↓                        │
│        │                        │         buildAgentflow.ts                 │
│        │                        │         (executeAgentFlow)                │
│        │                        │                  │                        │
│        ←──────── SSE ──────────←←─────────────────←                        │
│   EventSource                                                               │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 1. UI-Einstiegspunkt

### Datei: `packages/ui/src/views/chatmessage/ChatMessage.tsx`

#### Nachricht senden: `handleSubmit()` (Zeile ~899)

```typescript
// Zeile 947-958: Parameter zusammenstellen
const params = {
    question: input,           // User-Eingabe
    chatId,                    // Session ID
    form?: selectedInput,      // Form-Inputs (optional)
    uploads?: uploads,         // Dateianhänge (optional)
    streaming: true,           // SSE aktiviert
    humanInput?: humanInput,   // HumanInput Node Daten
    action?: action,           // Benutzeraktion
    leadEmail?: leadEmail      // Lead Email
}
```

#### Streaming-Entscheidung (Zeile ~960-963)

```typescript
if (isChatFlowAvailableToStream) {
    // SSE: Server-Sent Events
    fetchResponseFromEventStream(params)  // Zeile 1009
} else {
    // HTTP: Polling
    predictionApi.sendMessageAndGetPrediction(params)  // Zeile 963
}
```

#### SSE Event Handler (Zeile ~1026-1091)

```typescript
switch (payload.event) {
    case 'start':
        // Leere Bot-Nachricht hinzufügen
        setMessages([...prevMessages, { message: '', type: 'apiMessage' }])
        break

    case 'token':
        // Text Token-für-Token updaten
        updateLastMessage(payload.data)
        break

    case 'agentFlowExecutedData':
        // Node-Ausführungsstatus (NEU für AgentFlow!)
        updateAgentFlowExecutedData(payload.data)
        break

    case 'sourceDocuments':
        updateLastMessageSourceDocuments(payload.data)
        break

    case 'usedTools':
        updateLastMessageUsedTools(payload.data)
        break

    case 'metadata':
        // Finale Antwort-Metadaten
        updateMetadata(payload.data)
        break

    case 'error':
        updateErrorMessage(payload.data)
        break

    case 'end':
        // Streaming beendet
        setLoading(false)
        break
}
```

---

## 2. API-Einstiegspunkte

### Zwei parallele Routes

| Route | Controller | Verwendung |
|-------|-----------|------------|
| `/api/v1/predictions/:id` | predictionsController | **Externe API** (Chatbot-Embed, API-Aufrufe) |
| `/api/v1/internal-prediction/:id` | internalPredictionsController | **Interne API** (UI direkt) |

### 2.1 Externe API: `/api/v1/predictions/:id`

**Datei:** `packages/server/src/controllers/predictions/index.ts:14-100`

```typescript
const createPrediction = async (req, res) => {
    // 1. Validierung (Zeile 16-27)
    const chatflowid = req.params.id

    // 2. Domain-Check für eingebetteten Chatbot (Zeile 32-53)
    // Prüft ob Origin erlaubt ist

    // 3. Streaming Setup (Zeile 58-86)
    if (req.body.streaming) {
        const chatId = req.body.chatId || uuidv4()

        // SSE Client registrieren
        sseStreamer.addExternalClient(chatId, res)  // ← EXTERNAL!

        // HTTP Headers für SSE
        res.setHeader('Content-Type', 'text/event-stream')
        res.setHeader('Cache-Control', 'no-cache')
        res.setHeader('Connection', 'keep-alive')
        res.setHeader('X-Accel-Buffering', 'no')
        res.flushHeaders()

        // Redis für Queue-Mode
        if (process.env.MODE === MODE.QUEUE) {
            getRunningExpressApp().redisSubscriber.subscribe(chatId)
        }
    }

    // 4. Verarbeitung starten
    await predictionsServices.buildChatflow(req)

    // 5. Metadaten streamen
    sseStreamer.streamMetadataEvent(chatId, metadata)
}
```

### 2.2 Interne API: `/api/v1/internal-prediction/:id`

**Datei:** `packages/server/src/controllers/internal-predictions/index.ts:8-49`

```typescript
const createInternalPrediction = async (req, res) => {
    if (req.body.streaming) {
        // SSE Setup (fast identisch!)
        sseStreamer.addClient(chatId, res)  // ← INTERNAL!

        res.setHeader('Content-Type', 'text/event-stream')
        res.setHeader('Cache-Control', 'no-cache')
        res.setHeader('Connection', 'keep-alive')
        res.setHeader('X-Accel-Buffering', 'no')
        res.flushHeaders()

        if (process.env.MODE === MODE.QUEUE) {
            getRunningExpressApp().redisSubscriber.subscribe(chatId)
        }

        // Verarbeitung
        await utilBuildChatflow(req, true)  // isInternal = true

        // Cleanup
        sseStreamer.removeClient(chatId)
    }
}
```

### ⚠️ Doppelte Logik: SSE Setup

```
┌────────────────────────────────┬────────────────────────────────┐
│ predictions/index.ts           │ internal-predictions/index.ts  │
├────────────────────────────────┼────────────────────────────────┤
│ sseStreamer.addExternalClient()│ sseStreamer.addClient()        │
│ res.setHeader(...)            │ res.setHeader(...)             │
│ res.flushHeaders()            │ res.flushHeaders()             │
│ redisSubscriber.subscribe()   │ redisSubscriber.subscribe()    │
├────────────────────────────────┴────────────────────────────────┤
│ IDENTISCHER CODE - NUR addExternalClient vs addClient ANDERS!  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 3. Verarbeitung: buildChatflow.ts

**Datei:** `packages/server/src/utils/buildChatflow.ts` (1327 Zeilen)

### Hauptfunktion: `utilBuildChatflow()`

```
┌─────────────────────────────────────────────────────────────────┐
│                    utilBuildChatflow()                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  SCHRITT 1: Validierung & Setup (Zeile ~400-500)               │
│  ├─ Chatflow aus DB laden                                       │
│  ├─ Workspace-Isolation prüfen                                  │
│  └─ API-Key validieren                                          │
│                                                                 │
│  SCHRITT 2: Graph-Konstruktion (Zeile ~500-650)                │
│  ├─ flowData JSON parsen                                        │
│  ├─ Nodes & Edges extrahieren                                   │
│  ├─ Starting/Ending Nodes identifizieren                        │
│  └─ constructGraphs() → Vorwärts- & Rückwärts-Graph            │
│                                                                 │
│  SCHRITT 3: AgentFlow-Erkennung (Zeile 691-705)                │
│  ├─ Check: Hat Ending Node "Multi Agents" oder "Sequential"?   │
│  │                                                              │
│  │  const agentflowNodeNames = ['multiAgent', 'sequentialAgent']│
│  │  const isAgentFlow = endingNodes.some(                       │
│  │      node => agentflowNodeNames.includes(node.data.name)     │
│  │  )                                                           │
│  │                                                              │
│  ├─ IF isAgentFlow → buildAgentGraph()                         │
│  └─ ELSE → normale Chatflow-Verarbeitung                       │
│                                                                 │
│  SCHRITT 4: Chat-Historie laden (Zeile 695-705)                │
│  └─ getChatHistory() mit Memory-Nodes                          │
│                                                                 │
│  SCHRITT 5: Variablen & Config (Zeile 708-719)                 │
│  ├─ availableVariables aus DB                                   │
│  ├─ nodeOverrides, variableOverrides                            │
│  └─ flowConfig erstellen                                        │
│                                                                 │
│  SCHRITT 6: Flow-Building (Zeile 724-754)                      │
│  └─ buildFlow() → BFS-Traversierung, Nodes initialisieren      │
│                                                                 │
│  SCHRITT 7: Execution (Zeile 758+)                             │
│  ├─ IF isAgentFlow:                                            │
│  │   └─ buildAgentGraph() aufrufen                             │
│  └─ ELSE:                                                       │
│      └─ Normale sequenzielle Ausführung                        │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### AgentFlow-Aufruf (Zeile ~758-831)

```typescript
if (isAgentFlow) {
    const streamResults = await buildAgentGraph({
        agentflow: chatflow,
        flowConfig,
        incomingInput,
        nodes,
        edges,
        initializedNodes: reactFlowNodes,
        endingNodeIds,
        startingNodeIds,
        depthQueue,
        chatHistory,
        uploadedFilesContent,
        appDataSource,
        componentNodes,
        sseStreamer,
        shouldStreamResponse: true,  // ← IMMER TRUE!
        cachePool,
        baseURL,
        signal,
        orgId,
        workspaceId
    })
}
```

---

## 4. AgentFlow Execution Engine

### Datei: `packages/server/src/utils/buildAgentflow.ts` (2343 Zeilen)

### Hauptfunktion: `executeAgentFlow()` (Zeile 1501)

```
┌─────────────────────────────────────────────────────────────────┐
│                      executeAgentFlow()                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  1. INPUT PARSING (Zeile 1529-1547)                            │
│  ├─ question, form, uploads extrahieren                         │
│  ├─ history validieren (validateHistorySchema)                  │
│  ├─ sessionId & apiMessageId generieren                         │
│  └─ prependedChatHistory vorbereiten                           │
│                                                                 │
│  2. FLOW DATA PARSING (Zeile 1551-1557)                        │
│  ├─ chatflow.flowData JSON parsen                               │
│  ├─ stickyNoteAgentflow Nodes filtern (ignorieren)             │
│  ├─ Edges & Nodes extrahieren                                   │
│  ├─ startInputType identifizieren                               │
│  └─ Graphs konstruieren (vorwärts & rückwärts)                 │
│                                                                 │
│  3. EXECUTION SETUP (Zeile 1569-1600)                          │
│  ├─ getAPIOverrideConfig() laden                                │
│  ├─ nodeExecutionQueue initialisieren (FIFO)                   │
│  ├─ waitingNodes Map erstellen (für Multi-Input)               │
│  ├─ loopCounts Map initialisieren                              │
│  └─ agentFlowExecutedData Array (für UI Updates)               │
│                                                                 │
│  4. GRAPH-BASED EXECUTION LOOP (Zeile 1600+)                   │
│  │                                                              │
│  │  while (nodeExecutionQueue.length > 0) {                    │
│  │      const nodeId = nodeExecutionQueue.shift()              │
│  │      const node = nodesMap.get(nodeId)                       │
│  │                                                              │
│  │      // a) Variablen auflösen                               │
│  │      await resolveVariables(node.data, ...)                 │
│  │                                                              │
│  │      // b) Node ausführen                                   │
│  │      const result = await executeNode(node, ...)            │
│  │                                                              │
│  │      // c) Output verarbeiten                               │
│  │      await processNodeOutputs(result, node, ...)            │
│  │                                                              │
│  │      // d) Abhängige Nodes in Queue einreihen               │
│  │      dependentNodes.forEach(n => nodeExecutionQueue.push(n))│
│  │  }                                                           │
│  │                                                              │
│  └─────────────────────────────────────────────────────────────│
│                                                                 │
│  5. RESULT RETURN                                               │
│  └─ Return { text, sourceDocuments, usedTools, ... }           │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Wichtige Hilfsfunktionen

| Funktion | Zeile | Zweck |
|----------|-------|-------|
| `executeNode()` | ~1900-2200 | Einzelnen Node ausführen |
| `processNodeOutputs()` | ~1300-1450 | Output verarbeiten, nächste Nodes triggern |
| `resolveVariables()` | 216-350 | `{{}}` Variablen ersetzen |
| `updateAgentFlowNodeStatus()` | ~1200 | SSE Event für Node-Status senden |

---

## 5. Variablen-Handling

### Zwei-Stufen-Prozess

```
┌─────────────────────────────────────────────────────────────────┐
│                    VARIABLEN-AUFLÖSUNG                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Stufe 1: replaceInputsWithConfig()                            │
│  ─────────────────────────────────                             │
│  Datei: index.ts Zeile 1089                                    │
│  Zweck: API Override Config anwenden                            │
│                                                                 │
│  Beispiel:                                                      │
│  nodeData.inputs.apiKey = overrideConfig.apiKey                 │
│  nodeData.inputs.modelName = overrideConfig.modelName           │
│                                                                 │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Stufe 2: resolveVariables()                                   │
│  ───────────────────────────                                   │
│  Datei: buildAgentflow.ts Zeile 216                            │
│  Zweck: Template-Variablen ersetzen                             │
│                                                                 │
│  Unterstützte Templates:                                        │
│  ┌──────────────────────────┬─────────────────────────────────┐│
│  │ Variable                 │ Ersetzung                       ││
│  ├──────────────────────────┼─────────────────────────────────┤│
│  │ {{$question}}            │ User Input                      ││
│  │ {{$form.fieldName}}      │ Form-Feld Wert                  ││
│  │ {{$fileAttachments}}     │ Hochgeladene Dateien (Text)     ││
│  │ {{$chatHistory}}         │ Chat-Historie als Text          ││
│  │ {{$runtimeChatHistory}}  │ Chat-Historie Length            ││
│  │ {{$loopCount}}           │ Aktueller Loop-Zähler           ││
│  │ {{nodeName.output}}      │ Output eines vorherigen Nodes   ││
│  │ {{$variableName}}        │ Custom Variable aus DB          ││
│  └──────────────────────────┴─────────────────────────────────┘│
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Node-Output Weiterleitung

```
┌────────────┐     ┌────────────┐     ┌────────────┐
│   LLM_0    │────→│ Condition  │────→│   LLM_1    │
│            │     │            │     │            │
│ output:    │     │ checks:    │     │ input:     │
│ "Hello!"   │     │ LLM_0.out  │     │ {{LLM_0.   │
│            │     │            │     │  output}}  │
└────────────┘     └────────────┘     └────────────┘

Ablauf:
1. LLM_0 executed → result = { output: "Hello!" }
2. agentFlowExecutedData.push({ nodeId: 'LLM_0', output: "Hello!" })
3. Condition_0 wird getriggert → liest LLM_0.output
4. LLM_1 wird getriggert → resolveVariables ersetzt {{LLM_0.output}}
```

### ⚠️ Doppelte Logik: resolveVariables()

```
┌────────────────────────────────┬────────────────────────────────┐
│ buildAgentflow.ts:216          │ index.ts:1025                  │
├────────────────────────────────┼────────────────────────────────┤
│ export const resolveVariables  │ export const resolveVariables  │
│ async (                        │ async (                        │
│   reactFlowNodeData,           │   reactFlowNodeData,           │
│   question,                    │   question,                    │
│   form,                        │   form,                        │
│   ...                          │   ...                          │
│ )                              │ )                              │
├────────────────────────────────┴────────────────────────────────┤
│ IDENTISCHE FUNKTION - ZWEIMAL DEFINIERT!                        │
│ ~130 Zeilen pro Definition                                      │
└─────────────────────────────────────────────────────────────────┘
```

---

## 6. SSE Streaming

### Datei: `packages/server/src/utils/SSEStreamer.ts`

### Event-Typen

| Event | Methode | Zweck |
|-------|---------|-------|
| `start` | `streamStartEvent()` | Streaming startet (nur 1x!) |
| `token` | `streamTokenEvent()` | LLM-Output Token-für-Token |
| `agentFlowExecutedData` | `streamAgentFlowExecutedDataEvent()` | **Node-Status für AgentFlow** |
| `sourceDocuments` | `streamSourceDocumentsEvent()` | RAG Quellen |
| `usedTools` | `streamUsedToolsEvent()` | Aufgerufene Tools |
| `artifacts` | `streamArtifactsEvent()` | Generierte Inhalte |
| `action` | `streamActionEvent()` | Benutzer-Aktion erforderlich |
| `error` | `streamErrorEvent()` | Fehler-Nachricht |
| `end` | `removeClient()` | Streaming beendet → `[DONE]` |

### Client-Management

```typescript
class SSEStreamer {
    clients: {
        [chatId: string]: {
            clientType: 'INTERNAL' | 'EXTERNAL',
            response: Response,
            started?: boolean
        }
    } = {}

    addClient(chatId, res)          // Interne API
    addExternalClient(chatId, res)  // Externe API
    removeClient(chatId)            // Cleanup + [DONE] senden

    streamCustomEvent(chatId, eventType, data) {
        const client = this.clients[chatId]
        if (client) {
            client.response.write(`event: ${eventType}\n`)
            client.response.write(`data: ${JSON.stringify(data)}\n\n`)
        }
    }
}
```

### AgentFlow-spezifisches Streaming

```typescript
// In buildAgentflow.ts nach jedem Node

// 1. Node startet
sseStreamer?.streamAgentFlowExecutedDataEvent(chatId, {
    nodeId: 'llm_0',
    nodeName: 'LLM',
    status: 'INPROGRESS',
    output: null
})

// 2. Node beendet
sseStreamer?.streamAgentFlowExecutedDataEvent(chatId, {
    nodeId: 'llm_0',
    nodeName: 'LLM',
    status: 'SUCCEED',
    output: "Generated response..."
})

// 3. Bei Fehler
sseStreamer?.streamAgentFlowExecutedDataEvent(chatId, {
    nodeId: 'llm_0',
    nodeName: 'LLM',
    status: 'ERROR',
    error: "API Error..."
})
```

---

## 7. Identifizierte Duplikationen & Probleme

### 🔴 Kritische Duplikationen

#### 1. resolveVariables() - ZWEIMAL DEFINIERT
- `buildAgentflow.ts:216` (~130 Zeilen)
- `index.ts:1025` (~120 Zeilen)

**Problem:** Identische Logik, separate Implementierungen
**Lösung:** In gemeinsamen Utils-Export verschieben

#### 2. SSE Setup - DUPLIZIERT
- `controllers/predictions/index.ts:58-86`
- `controllers/internal-predictions/index.ts:28-37`

**Problem:** Identischer Code, nur `addClient` vs `addExternalClient`
**Lösung:** Middleware für SSE Setup erstellen

#### 3. Zwei Execution Engines
- `buildAgentflow.ts` → `executeAgentFlow()`
- `langgraph/` → `NativeLangGraphExecutor`

**Problem:** Welche wird wann verwendet? Unklar!
**Lösung:** Klare Dokumentation oder Konsolidierung

#### 4. Node-Output Verarbeitung
- In `buildAgentflow.ts`: `processNodeOutputs()` (~150 Zeilen)
- In `buildChatflow.ts`: Implizit in `buildFlow()` (~200 Zeilen)

**Problem:** Ähnliches Konzept, separate Implementierungen

### 📊 Komplexitäts-Metriken

| Datei | Zeilen | Rolle |
|-------|--------|-------|
| buildAgentflow.ts | 2343 | AgentFlow Execution Engine |
| buildChatflow.ts | 1327 | Entry Point, Routing |
| buildAgentGraph.ts | 1104 | Multi-Agent Orchestration |
| SSEStreamer.ts | ~200 | Real-time Streaming |
| ChatMessage.tsx | ~3000 | UI Interaction |
| **TOTAL** | **~8000** | Kern-Nachrichtenfluss |

---

## 8. Vollständiger Datenfluss-Diagramm

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         VOLLSTÄNDIGER NACHRICHTENFLUSS                       │
└─────────────────────────────────────────────────────────────────────────────┘

USER INPUT
    │
    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ UI: ChatMessage.tsx                                                          │
│ handleSubmit() → params = { question, chatId, form, uploads, streaming }    │
└─────────────────────────────────────┬───────────────────────────────────────┘
                                      │
              ┌───────────────────────┴───────────────────────┐
              │                                               │
         streaming=true                                  streaming=false
              │                                               │
              ▼                                               ▼
       EventSource                                      HTTP POST
       (SSE)                                           (Polling)
              │                                               │
              ▼                                               ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ API ROUTES                                                                   │
├─────────────────────────────────┬───────────────────────────────────────────┤
│ /api/v1/predictions/:id         │ /api/v1/internal-prediction/:id           │
│ (Externe API)                   │ (Interne API)                             │
│                                 │                                           │
│ predictionsController           │ internalPredictionsController             │
│ └─ sseStreamer.addExternalClient│ └─ sseStreamer.addClient                  │
└─────────────────────────────────┴───────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ predictionsServices.buildChatflow(req)                                       │
│ └─ utilBuildChatflow(req, isInternal)                                       │
└─────────────────────────────────────┬───────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ buildChatflow.ts: utilBuildChatflow()                                        │
│                                                                              │
│ 1. Chatflow aus DB laden                                                     │
│ 2. flowData parsen → Nodes & Edges                                          │
│ 3. constructGraphs() → Vorwärts/Rückwärts Graph                             │
│ 4. isAgentFlow Check                                                         │
└─────────────────────────────────────┬───────────────────────────────────────┘
                                      │
              ┌───────────────────────┴───────────────────────┐
              │                                               │
         isAgentFlow=true                               isAgentFlow=false
              │                                               │
              ▼                                               ▼
┌─────────────────────────────────────────┐   ┌───────────────────────────────┐
│ buildAgentGraph()                        │   │ Normale Chatflow-Verarbeitung │
│ └─ executeAgentFlow()                    │   │ Sequenzielle Node-Ausführung  │
└─────────────────────────────────────────┬┘   └───────────────────────────────┘
                                          │
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ buildAgentflow.ts: executeAgentFlow()                                        │
│                                                                              │
│ nodeExecutionQueue = [startingNodes]                                        │
│                                                                              │
│ while (queue.length > 0) {                                                   │
│     nodeId = queue.shift()                                                   │
│     node = nodesMap.get(nodeId)                                             │
│                                                                              │
│     // Stufe 1: API Overrides                                               │
│     replaceInputsWithConfig(node.data, overrideConfig)                      │
│                                                                              │
│     // Stufe 2: Template-Variablen                                          │
│     resolveVariables(node.data, question, form, ...)                        │
│     ├─ {{$question}} → "User input"                                         │
│     ├─ {{$form.name}} → "John"                                              │
│     └─ {{llm_0.output}} → "Previous response"                               │
│                                                                              │
│     // Node ausführen                                                        │
│     result = await executeNode(node, ...)                                   │
│                                                                              │
│     // SSE: Node-Status senden                                              │
│     sseStreamer.streamAgentFlowExecutedDataEvent(chatId, {                  │
│         nodeId, nodeName, status: 'SUCCEED', output: result                 │
│     })                                                                       │
│                                                                              │
│     // Output speichern für nächste Nodes                                   │
│     agentFlowExecutedData.push({ nodeId, output: result })                  │
│                                                                              │
│     // Abhängige Nodes in Queue                                             │
│     dependentNodes.forEach(n => queue.push(n))                              │
│ }                                                                            │
└─────────────────────────────────────────┬───────────────────────────────────┘
                                          │
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ SSEStreamer.ts                                                               │
│                                                                              │
│ Events während Execution:                                                    │
│ ├─ 'start' → { chatId }                                                     │
│ ├─ 'token' → "Hello" → "Hello world" → "Hello world!"                       │
│ ├─ 'agentFlowExecutedData' → { nodeId, status, output }                     │
│ ├─ 'sourceDocuments' → [{ pageContent, metadata }]                          │
│ ├─ 'usedTools' → [{ tool, toolInput, toolOutput }]                          │
│ └─ 'end' → [DONE]                                                           │
└─────────────────────────────────────────┬───────────────────────────────────┘
                                          │
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ UI: ChatMessage.tsx Event Handler                                            │
│                                                                              │
│ eventSource.onmessage = (event) => {                                        │
│     switch (event.type) {                                                    │
│         case 'agentFlowExecutedData':                                        │
│             // Node-Visualisierung updaten                                   │
│             updateAgentFlowExecutedData(data)                               │
│                                                                              │
│         case 'token':                                                        │
│             // Chat-Nachricht updaten                                        │
│             appendToLastMessage(data)                                       │
│                                                                              │
│         case 'end':                                                          │
│             // Loading beenden                                               │
│             setLoading(false)                                               │
│     }                                                                        │
│ }                                                                            │
└─────────────────────────────────────────────────────────────────────────────┘
                                          │
                                          ▼
                                    USER SIEHT
                                     ANTWORT
```

---

## 9. Empfehlungen für Refactoring

### Priorität 1: Duplikate entfernen

1. **resolveVariables()** → Eine Definition in `packages/server/src/utils/variableResolver.ts`
2. **SSE Setup** → Middleware `setupSSEResponse(res, chatId, isExternal)`

### Priorität 2: Klarheit schaffen

1. **Execution Engine** → Entscheiden: `executeAgentFlow()` ODER `LangGraph`?
2. **Dokumentation** → Wann welcher Pfad? Flowchart in Code-Kommentaren

### Priorität 3: Testbarkeit

1. **Unit Tests** für `resolveVariables()`, `processNodeOutputs()`
2. **Integration Tests** für kompletten Message Flow

---

## Anhang: Datei-Referenzen

| Aspekt | Datei | Zeilen |
|--------|-------|--------|
| UI Nachricht senden | `packages/ui/src/views/chatmessage/ChatMessage.tsx` | ~899-1100 |
| API Route extern | `packages/server/src/controllers/predictions/index.ts` | 14-100 |
| API Route intern | `packages/server/src/controllers/internal-predictions/index.ts` | 8-49 |
| Flow Routing | `packages/server/src/utils/buildChatflow.ts` | 691-831 |
| AgentFlow Engine | `packages/server/src/utils/buildAgentflow.ts` | 1501-2343 |
| Multi-Agent | `packages/server/src/utils/buildAgentGraph.ts` | 1-1104 |
| SSE Streaming | `packages/server/src/utils/SSEStreamer.ts` | 1-200 |
| Variablen-Auflösung (1) | `packages/server/src/utils/buildAgentflow.ts` | 216-350 |
| Variablen-Auflösung (2) | `packages/components/src/index.ts` | 1025-1150 |
| LangGraph Engine | `packages/server/src/utils/langgraph/` | - |
