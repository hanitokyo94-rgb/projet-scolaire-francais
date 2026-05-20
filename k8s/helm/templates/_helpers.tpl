{{/*
Expand the name of the chart.
*/}}
{{- define "dorx.name" -}}
{{- default .Chart.Name .Values.global.name | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/*
Create a default fully qualified app name.
Truncate at 63 chars because some Kubernetes name fields are limited to this.
*/}}
{{- define "dorx.fullname" -}}
{{- printf "%s" (include "dorx.name" .) | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/*
Chart label: name + version
*/}}
{{- define "dorx.chart" -}}
{{- printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/*
Common labels applied to all resources
*/}}
{{- define "dorx.labels" -}}
helm.sh/chart: {{ include "dorx.chart" . }}
{{ include "dorx.selectorLabels" . }}
{{- if .Chart.AppVersion }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
{{- end }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end }}

{{/*
Selector labels — used in matchLabels + selector.matchLabels
*/}}
{{- define "dorx.selectorLabels" -}}
app.kubernetes.io/name: {{ include "dorx.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

{{/*
API-specific labels
*/}}
{{- define "dorx.api.labels" -}}
{{ include "dorx.labels" . }}
app.kubernetes.io/component: api
{{- end }}

{{- define "dorx.api.selectorLabels" -}}
{{ include "dorx.selectorLabels" . }}
app.kubernetes.io/component: api
{{- end }}

{{/*
Bot-specific labels
*/}}
{{- define "dorx.bot.labels" -}}
{{ include "dorx.labels" . }}
app.kubernetes.io/component: bot
{{- end }}

{{- define "dorx.bot.selectorLabels" -}}
{{ include "dorx.selectorLabels" . }}
app.kubernetes.io/component: bot
{{- end }}

{{/*
Redis API labels
*/}}
{{- define "dorx.redis.api.selectorLabels" -}}
{{ include "dorx.selectorLabels" . }}
app.kubernetes.io/component: redis-api
{{- end }}

{{/*
Redis Queue labels
*/}}
{{- define "dorx.redis.queue.selectorLabels" -}}
{{ include "dorx.selectorLabels" . }}
app.kubernetes.io/component: redis-queue
{{- end }}

{{/*
Service account name
*/}}
{{- define "dorx.serviceAccountName" -}}
{{- if .Values.rbac.create }}
{{- default (include "dorx.fullname" .) .Values.rbac.serviceAccountName }}
{{- else }}
{{- default "default" .Values.rbac.serviceAccountName }}
{{- end }}
{{- end }}

{{/*
Resolved image tag — prefer explicit component tag, fallback to global.tag
*/}}
{{- define "dorx.api.image" -}}
{{- $tag := .Values.api.image.tag | default .Values.global.tag }}
{{- printf "%s/%s:%s" .Values.global.registry .Values.api.image.repository $tag }}
{{- end }}

{{- define "dorx.bot.image" -}}
{{- $tag := .Values.bot.image.tag | default .Values.global.tag }}
{{- printf "%s/%s:%s" .Values.global.registry .Values.bot.image.repository $tag }}
{{- end }}
