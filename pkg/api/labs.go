package api

import (
	"net/http"
	"sort"

	"github.com/grafana/grafana/pkg/api/response"
	contextmodel "github.com/grafana/grafana/pkg/services/contexthandler/model"
	"github.com/grafana/grafana/pkg/services/featuremgmt"
)

// LabsFeatureToggle describes a feature toggle and its state on this server.
type LabsFeatureToggle struct {
	Name            string `json:"name"`
	Description     string `json:"description,omitempty"`
	Stage           string `json:"stage,omitempty"`
	Enabled         bool   `json:"enabled"`
	FrontendOnly    bool   `json:"frontendOnly,omitempty"`
	RequiresRestart bool   `json:"requiresRestart,omitempty"`
	RequiresDevMode bool   `json:"requiresDevMode,omitempty"`
	// Unknown is set for toggles enabled in the config that Grafana doesn't define.
	Unknown bool `json:"unknown,omitempty"`
}

// GetLabsFeatureToggles lists every defined feature toggle and whether it is enabled on this server.
func (hs *HTTPServer) GetLabsFeatureToggles(c *contextmodel.ReqContext) response.Response {
	list, err := featuremgmt.GetEmbeddedFeatureList()
	if err != nil {
		return response.Error(http.StatusInternalServerError, "Failed to load feature toggle definitions", err)
	}

	enabled := hs.Features.GetEnabled(c.Req.Context())
	toggles := make([]LabsFeatureToggle, 0, len(list.Items))
	known := make(map[string]bool, len(list.Items))

	for _, item := range list.Items {
		if item.DeletionTimestamp != nil {
			continue
		}
		known[item.Name] = true
		toggles = append(toggles, LabsFeatureToggle{
			Name:            item.Name,
			Description:     item.Spec.Description,
			Stage:           item.Spec.Stage,
			Enabled:         enabled[item.Name],
			FrontendOnly:    item.Spec.FrontendOnly,
			RequiresRestart: item.Spec.RequiresRestart,
			RequiresDevMode: item.Spec.RequiresDevMode,
		})
	}

	for name, on := range enabled {
		if !known[name] && on {
			toggles = append(toggles, LabsFeatureToggle{Name: name, Enabled: true, Unknown: true})
		}
	}

	sort.Slice(toggles, func(i, j int) bool { return toggles[i].Name < toggles[j].Name })

	return response.JSON(http.StatusOK, toggles)
}
