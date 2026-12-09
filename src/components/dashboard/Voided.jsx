import React, { useState } from 'react';
import mergeActionColumns from '../common/mergeActionColumns';
import autoSizeColumns from '../common/autoSizeColumns';
const ICON_COLOR = '#2757aa';
import { FaCircle, FaEye, FaInfoCircle } from 'react-icons/fa';
import StatusDot, { DOT_COLORS } from '../common/StatusDot';
import Box from '@mui/material/Box';
import DocDetailsDialog from '../dialogs/DashboardDocDetailsDialog';
import logo from '../../images/ZFBLU.webp'

import {
  DataGrid,
  GridToolbarFilterButton,
  GridToolbarExport,
  GridToolbarQuickFilter,
  GridToolbarContainer,
} from '@mui/x-data-grid';
import HumanizedDate from '../common/HumanizedDate';
import { ALIGNSYS_WEBSITE } from '../../config/links';


function Voided(props) {
  const [opendialogdocdetails, setOpenDialogDocDetails] = useState(false)
  const [document, setDocument] = useState({})
  const [documentsigners, setDocumentSigners] = useState([])
  // Sort the inbox data based on docdate in descending order
  const sortedVoided = [...props.voided].sort((a, b) => new Date(b.docdate) - new Date(a.docdate));



  const columns = [
    { field: 'title', headerName: 'Title', width: 500, cellClassName: 'overflow-cell', },


    {
      field: 'action1',
      headerName: 'Preview',
      width: 80,
      renderCell: (params) => {
        const handleClick = () => {
          props.previewFile(params.row.guid, params.row.signedcomplete, params.row.declined, params.row.title)
        };

        return (
          // <ButtonComponent cssClass='e-custom-light' onClick={handleClick} style={{textTransform: 'none',fontWeight:'lighter',fontSize:'10.5px',width:'100%',textAlign:'center'}}   disabled={false}> <i className="fas fa-eye mx-1" ></i> Preview</ButtonComponent>
          <FaEye
            onClick={handleClick}
            size={15}
            color={ICON_COLOR}
          />
        );
      },
      filterable: false,
      sortable: false
    },


    {
      field: 'action2',
      headerName: 'More Details',
      width: 100,
      renderCell: (params) => {
        const handleClick = () => {
          viewDocDetails(params.row, params.row.signers)
          // alert(`ID: ${params.row.signers}`);
        };

        return (
          // <ButtonComponent cssClass='e-custom-primary' onClick={handleClick} style={{textTransform: 'none',fontWeight:'lighter',fontSize:'10.5px',width:'100%',textAlign:'center'}}  disabled={false}> <i class="fas fa-info-circle mx-1"></i> More Details </ButtonComponent> 
          <FaInfoCircle
            onClick={handleClick}
            size={15}
            color={ICON_COLOR}
          />
        );
      },
      filterable: false,
      sortable: false
    },



    // { field: 'docdate', headerName: 'Created', width: 230,filterable: false,sortable: false},
    {
      field: 'docdate',
      headerName: 'Created',
      width: 140,
      renderCell: (params) => <HumanizedDate dateStr={params.row.docdate} />,
      filterable: false,
      sortable: false,
    },


    // { field: 'owner', headerName: 'Owner', width: 200 },

    {
      // Who voided it (sent by the server as voided_by: { by, role, at, reason }).
      field: 'voidedBy',
      headerName: 'Voided by',
      width: 240,
      valueGetter: (params) => params.row.voided_by?.by || '',
      renderCell: (params) => {
        const v = params.row.voided_by;
        if (!v?.by) return <span style={{ color: '#9ca3af' }}>Not recorded</span>;
        const role = v.role === 'owner' ? 'sender' : v.role === 'signer' ? 'signer' : '';
        return (
          <span title={v.reason ? `Reason: ${v.reason}` : undefined} style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {v.by}{role && <span style={{ color: '#6D7386' }}> · {role}</span>}
          </span>
        );
      },
    },

    { field: 'guid', headerName: 'Guid', width: 300 },




  ];
  const visibleColumns = columns.filter((column) => column.field !== 'owner');


  let CustomToolbar = () => {
    return (
      <GridToolbarContainer>
        <GridToolbarQuickFilter

        />
        <GridToolbarFilterButton

        />
        {/* <GridToolbarDensitySelector /> */}
        <GridToolbarExport />
      </GridToolbarContainer>
    );
  }
  let viewDocDetails = (document, signers) => {
    setOpenDialogDocDetails(true)
    setDocument(document)
    setDocumentSigners(signers)
  }

  const getRowId = (row) => row.guid;


  return (
    <div className="tab-fill">
      <DocDetailsDialog
        setOpenDialogDocDetails={setOpenDialogDocDetails}
        opendialogdocdetails={opendialogdocdetails}
        document={document}
        documentsigners={documentsigners}
        refreshdata={props.refreshdata}
        type={'voided'}

      />

      <Box className="tab-table-fill" sx={{ width: '100%', fontSize: '12px' }}>
        {/* <h6  className='text-dark p-1 mx-3' style={{ fontSize: '12.5px', backgroundColor:'#ecf4fc' }} >
          <FaCircle className="dot text-secondary shadow-lg mx-2" style={{ fontSize: '11px', verticalAlign: '-0.125em' }} aria-hidden="true" /> 
          Voided 
          <span style={{ fontSize: '13.5px' }}> ( {props.voided.length} )</span>
        </h6> */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#ecf4fc', padding: '5px 5px' }}>
          <div className='row '>
            <h6 className='text-dark col-lg-12 col-md-12 col-sm-12 p-1 mx-3' style={{ fontSize: '12.8px' }}>
              <StatusDot color={DOT_COLORS.voided} size={12} style={{ margin: '0 8px' }} />
              Voided <span style={{ fontSize: '13.5px' }}>({props.voided ? <>{props.voided.length}</> : <></>})</span>
            </h6>
          </div>
        </div>

        <DataGrid
          rows={sortedVoided}
          columns={autoSizeColumns(mergeActionColumns(columns), sortedVoided)}
          density='compact'
          className="App-header5 app-table"
          components={{
            Toolbar: CustomToolbar,
          }}

          initialState={{
            pagination: {
              paginationModel: {
                pageSize: 100,
              },
            },
          }}
          pageSizeOptions={[15, 20, 100]}
          // checkboxSelection
          disableRowSelectionOnClick
          sx={{
            fontSize: "12px",
            fontWeight: "lighter",
            backgroundColor: "#fff",
            borderRadius: "0 !important", // Removes border-radius
          }}
          getRowId={getRowId}

        />
        <div className="d-flex justify-content-end card-footer  mx-3 mt-2 bg-white mb-0">
          <a href={ALIGNSYS_WEBSITE} target="_blank" rel="noopener noreferrer">
            <img src={logo} alt="Alignsys" style={{ height: 32, width: 'auto', maxWidth: 140, objectFit: 'contain', display: 'inline-block' }} />
          </a>
        </div>
      </Box>
    </div>
  );
}

export default Voided;