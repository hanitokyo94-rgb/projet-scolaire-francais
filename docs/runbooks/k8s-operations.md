# K8s Operations Runbook — Dorx

**Audience:** On-call engineers  
**Cluster namespace:** `dorx`  
**Helm release name:** `dorx`

---

## Prerequisites

```bash
# Verify cluster access
kubectl cluster-info
kubectl get nodes

# Verify Helm release
helm status dorx -n dorx
helm history dorx -n dorx
```

---

## 1. Deploy / Upgrade

```bash
# Standard upgrade (CI does this automatically on push to main)
helm upgrade dorx k8s/helm \
  --install \
  --namespace dorx \
  --values k8s/helm/values.production.yaml \
  --set global.tag=<GIT_SHA> \
  --atomic \
  --timeout 10m \
  --history-max 5

# Dry-run first (verify rendered manifests)
helm upgrade dorx k8s/helm \
  --install \
  --namespace dorx \
  --values k8s/helm/values.production.yaml \
  --set global.tag=<GIT_SHA> \
  --dry-run
```

---

## 2. Rollback

```bash
# List revision history
helm history dorx -n dorx

# Roll back to previous release
helm rollback dorx -n dorx --wait

# Roll back to specific revision
helm rollback dorx 3 -n dorx --wait

# Verify pods came back healthy
kubectl rollout status deployment/dorx-api -n dorx
kubectl rollout status deployment/dorx-bot -n dorx
```

Also available as a GitHub Actions manual workflow:  
**Actions → Rollback Production → Run workflow**

---

## 3. Pod Management

```bash
# List all dorx pods
kubectl get pods -n dorx -o wide

# Get pod details (events, status)
kubectl describe pod <POD_NAME> -n dorx

# Restart API deployment (rolling restart — zero downtime)
kubectl rollout restart deployment/dorx-api -n dorx

# Restart bot (will cause ~60s Discord reconnect — Recreate strategy)
kubectl rollout restart deployment/dorx-bot -n dorx

# Force delete a stuck pod (last resort)
kubectl delete pod <POD_NAME> -n dorx --grace-period=0 --force
```

---

## 4. Logs

```bash
# Stream API logs (all replicas)
kubectl logs -n dorx -l app.kubernetes.io/component=api -f --prefix

# Stream bot logs
kubectl logs -n dorx -l app.kubernetes.io/component=bot -f

# Previous container logs (after crash)
kubectl logs -n dorx <POD_NAME> --previous

# Export last 1000 lines to file
kubectl logs -n dorx <POD_NAME> --tail=1000 > /tmp/dorx-api.log

# With Loki (if installed)
# logcli query '{namespace="dorx", app="dorx-api"}' --tail
```

---

## 5. Scaling

```bash
# Manual scale API (bypasses HPA temporarily)
kubectl scale deployment dorx-api -n dorx --replicas=5

# Check HPA status
kubectl get hpa -n dorx
kubectl describe hpa dorx-api -n dorx

# Disable HPA temporarily (set replicas manually)
kubectl patch hpa dorx-api -n dorx \
  -p '{"spec":{"minReplicas":3,"maxReplicas":3}}'

# Re-enable HPA to normal values
helm upgrade dorx k8s/helm -n dorx \
  --values k8s/helm/values.production.yaml \
  --reuse-values
```

---

## 6. Secrets (External Secrets Operator)

```bash
# Check ESO sync status
kubectl get externalsecrets -n dorx
kubectl describe externalsecret dorx-secrets -n dorx

# Force re-sync secrets (triggers immediate pull from Doppler)
kubectl annotate externalsecret dorx-secrets \
  -n dorx \
  force-sync=$(date +%s) \
  --overwrite

# Verify the synced K8s Secret exists
kubectl get secret dorx-secrets -n dorx

# Check which env vars are in the secret (base64 encoded)
kubectl get secret dorx-secrets -n dorx -o json | \
  jq '.data | keys'

# Rotate a single secret (update in Doppler, then force-sync ESO)
# 1. Update the value in Doppler dashboard
# 2. Force-sync ESO (see above)
# 3. Rolling restart to pick up new secret:
kubectl rollout restart deployment/dorx-api -n dorx
kubectl rollout restart deployment/dorx-bot -n dorx
```

---

## 7. ConfigMap Changes (Non-Secret Config)

```bash
# Edit ConfigMap values (migration stages, log level, etc.)
kubectl edit configmap dorx-config -n dorx

# Changes take effect on next pod restart
kubectl rollout restart deployment/dorx-api -n dorx
```

---

## 8. Port Forwarding (Local Debugging)

```bash
# Forward API to localhost:1096
kubectl port-forward svc/dorx-api -n dorx 1096:80

# Forward Prometheus to localhost:9090
kubectl port-forward svc/kube-prometheus-stack-prometheus \
  -n monitoring 9090:9090

# Forward Grafana to localhost:3000
kubectl port-forward svc/kube-prometheus-stack-grafana \
  -n monitoring 3000:80

# Forward Jaeger to localhost:16686
kubectl port-forward svc/jaeger-query \
  -n monitoring 16686:16686
```

---

## 9. PodDisruptionBudget

```bash
# Check PDB status (minAvailable enforcement)
kubectl get pdb -n dorx

# During maintenance — temporarily relax PDB if needed
kubectl patch pdb dorx-api -n dorx \
  -p '{"spec":{"minAvailable":0}}'

# Restore after maintenance
helm upgrade dorx k8s/helm -n dorx \
  --values k8s/helm/values.production.yaml \
  --reuse-values
```

---

## 10. Network Policy Debugging

```bash
# Test connectivity from API pod to an external DB
API_POD=$(kubectl get pod -n dorx -l app.kubernetes.io/component=api \
  -o jsonpath='{.items[0].metadata.name}')

kubectl exec -n dorx $API_POD -- \
  nc -zv <DB_HOST> <DB_PORT>

# Check current NetworkPolicies
kubectl get networkpolicies -n dorx
kubectl describe networkpolicy dorx-api -n dorx
```

---

## 11. Certificate Management

```bash
# Check TLS certificate status
kubectl get certificate -n dorx
kubectl describe certificate dorx-tls -n dorx

# Force cert renewal (if expiring)
kubectl delete certificate dorx-tls -n dorx
# cert-manager will recreate it automatically

# Check cert-manager logs
kubectl logs -n cert-manager \
  -l app=cert-manager --tail=100
```

---

## 12. Common Failure Scenarios

### API pod CrashLoopBackOff
```bash
kubectl describe pod <POD_NAME> -n dorx   # Check events
kubectl logs <POD_NAME> -n dorx --previous  # Crash logs
# Common causes: bad env var, DB unreachable, OOM
```

### Bot pod stuck in Terminating
```bash
# Bot uses Recreate strategy — old pod must die before new one starts
kubectl delete pod <POD_NAME> -n dorx --grace-period=0 --force
```

### ESO secret not syncing
```bash
kubectl describe externalsecret dorx-secrets -n dorx
# Check "Status.Conditions" — will show Doppler auth errors
# Fix: verify doppler-token secret is correct
kubectl get secret doppler-token -n dorx -o jsonpath='{.data.serviceToken}' | base64 -d
```

### HPA not scaling
```bash
kubectl describe hpa dorx-api -n dorx
# Requires metrics-server installed:
kubectl top pods -n dorx
# If metrics-server missing: install kube-prometheus-stack adapter
```

### Ingress 502/503
```bash
kubectl get ingress -n dorx
kubectl describe ingress dorx -n dorx
kubectl get pods -n ingress-nginx  # Check nginx pods are running
# Verify backend pods are Ready
kubectl get endpoints dorx-api -n dorx
```

---

## 13. Helm Chart Development

```bash
# Render templates locally (no cluster needed)
helm template dorx k8s/helm \
  -f k8s/helm/values.yaml \
  --namespace dorx

# Lint chart
helm lint k8s/helm -f k8s/helm/values.production.yaml

# Test chart install (dry-run against real cluster)
helm install dorx k8s/helm \
  --namespace dorx \
  --values k8s/helm/values.production.yaml \
  --dry-run \
  --debug

# Diff current release vs new chart (requires helm-diff plugin)
helm diff upgrade dorx k8s/helm \
  -f k8s/helm/values.production.yaml \
  --set global.tag=<NEW_SHA>
```

---

## 14. Emergency Procedures

### Full namespace restart (rolling, zero downtime)
```bash
kubectl rollout restart deployment -n dorx
```

### Take bot offline (e.g., Discord incident)
```bash
kubectl scale deployment dorx-bot -n dorx --replicas=0
# Restore:
kubectl scale deployment dorx-bot -n dorx --replicas=1
```

### Drain a node (before maintenance)
```bash
kubectl drain <NODE_NAME> --ignore-daemonsets --delete-emptydir-data
# After maintenance:
kubectl uncordon <NODE_NAME>
```

### Delete and reinstall Helm release (last resort)
```bash
helm uninstall dorx -n dorx
kubectl delete namespace dorx  # WARNING: destroys all PVCs
# Reinstall from scratch
kubectl apply -f k8s/namespace.yaml
helm install dorx k8s/helm \
  --namespace dorx \
  --values k8s/helm/values.production.yaml \
  --set global.tag=latest
```

---

*Last updated: 2026-05-21 | Phase 14 — Kubernetes & Helm Production Deployment*
